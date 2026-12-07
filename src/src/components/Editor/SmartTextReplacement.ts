// ProseMirror extension that rewrites common ASCII sequences into typographic
// glyphs as the user types. Inspired by Markdown smartypants rules.
//
// Today this handles a handful of patterns that are unambiguous and safe to
// substitute: `--` -> en-dash, `->` -> right arrow, `=>` -> double right arrow
// and, at the start of a fresh line, `---` -> horizontal rule ("divider").
// It also completes Confluence/Jira-style status emoticons: `(-)`, `(x)`,
// `(/)`, and `(i)` become inline MUI status icons. Each rule is keyed on the
// last few characters of the text that would appear immediately before the
// caret if the default text insertion went through.
//
// `--` and `---` overlap, and `--` is substituted eagerly. Typing the third
// dash therefore cannot be matched by a plain `---` rule: the document already
// contains an en-dash (`–-` at the line start). The divider rule accepts both
// spellings, so the common per-keystroke path still completes `---` into a
// divider while `--` alone remains an en-dash.
//
// Two guard rails keep the substitution out of the user's way:
//   1. It is disabled inside code contexts (`codeBlock` nodes and the
//      inline `code` mark), where the literal ASCII sequence is almost
//      always what the author actually wants.
//   2. Pressing Backspace immediately after a substitution undoes it,
//      restoring the original ASCII sequence so it can be typed
//      literally. Typing the sequence again re-triggers the
//      substitution, so the rewrite is never a one-way trap.
//
// Every correction also records a short-lived chip state (see
// `SmartTextReplacementChip`) that lets the user undo it with a click or
// suspend all completions in this editor for a short while.

import { Extension } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import {
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction,
} from "@tiptap/pm/state";
import { Fragment, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import {
  SMART_STATUS_ICON_RULES,
  STATUS_ICON_NODE_NAME,
} from "./StatusIcon";

interface SmartReplacementRule {
  /** ASCII sequence that triggers the substitution. */
  pattern: string;
  /** Glyph to insert in place of `pattern`. */
  replacement: string;
}

/**
 * Rules are tried in declaration order. Each rule is matched against the
 * tail of the would-be-inserted text; longer patterns win naturally because
 * they only fire when the shorter patterns would also have matched.
 */
const smartReplacementRules: SmartReplacementRule[] = [
  { pattern: "--", replacement: "–" },
  { pattern: "->", replacement: "→" },
  { pattern: "=>", replacement: "⇒" },
];

/** How long the undo/suspend chip stays visible above a correction. */
export const SMART_TEXT_REPLACEMENT_CHIP_MS = 10_000;
/** How long the chip's "disable" button suspends completions. */
export const SMART_TEXT_REPLACEMENT_DISABLE_MS = 30_000;

const EN_DASH = "–";
const DIVIDER_PATTERN = "---";
// What the line looks like just before the third dash when the first two
// dashes already became an en-dash.
const EN_DASH_DIVIDER_PREFIX = `${EN_DASH}-`;

const smartTextReplacementPluginKey = new PluginKey("smartTextReplacement");

// Exported so tests can identify this plugin via reference equality
// against `editor.state.plugins[*].spec.key`. The constructor name
// passed above is not exposed as a property on the resulting
// `PluginKey`, so identity is the only reliable way to look it up.
export { smartTextReplacementPluginKey };

/** A correction this extension made, plus where it lives in the document.
 *
 *  `from` / `to` address the inserted glyph (or the horizontal-rule node)
 *  and are remapped when later edits move the surrounding text. `pattern`
 *  is the ASCII sequence to restore when the correction is undone. */
export interface SmartTextCorrection {
  kind: "glyph" | "divider" | "statusIcon";
  from: number;
  to: number;
  pattern: string;
  /** The inserted glyph; empty for a divider (which is a node). */
  replacement: string;
  /** Wall-clock deadline for the chip. */
  expiresAt: number;
}

/**
 * Where the most recent substitution is remembered. It lives on the
 * plugin's `state` (not in a closure) so that document transactions can
 * keep the chip anchored or invalidate it when the corrected content is
 * altered.
 */
export interface SmartTextReplacementState {
  correction: SmartTextCorrection | null;
  /** True only until the next user edit/selection change. */
  canUndoWithBackspace: boolean;
  /** Timestamp before which no completion may fire in this editor. */
  disabledUntil: number;
}

interface SmartTextReplacementMeta {
  correction?: SmartTextCorrection | null;
  canUndoWithBackspace?: boolean;
  disabledUntil?: number;
}

const META_KEY = "smartTextReplacement:correction";

const initialReplacementState: SmartTextReplacementState = {
  correction: null,
  canUndoWithBackspace: false,
  disabledUntil: 0,
};

/**
 * @returns how many characters immediately before the insertion point we
 * need to read so that, after appending the inserted text, every rule's
 * pattern can be checked at the tail of the resulting string.
 */
const maxRuleLength = (): number =>
  smartReplacementRules.reduce(
    (max, rule) => Math.max(max, rule.pattern.length),
    0,
  );

/** Longest status-emoticon token, e.g. `(-)`. */
const maxStatusTokenLength = (): number =>
  SMART_STATUS_ICON_RULES.reduce(
    (max, rule) => Math.max(max, rule.token.length),
    0,
  );

/**
 * True when text inserted at `pos` would land inside a code context —
 * a `codeBlock` node or text carrying the inline `code` mark. The
 * substitution rules are ASCII-to-typography conveniences, so they must
 * never fire there.
 *
 * The checks go through `state.schema` rather than `editor.isActive(...)`
 * because `isActive` throws when the editor was built without the named
 * node/mark (e.g. tests that disable `codeBlock`), while a schema lookup
 * simply returns `undefined`.
 */
const isCodeContext = (state: EditorState, pos: number): boolean => {
  const { doc, schema } = state;
  const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)));

  if (schema.nodes.codeBlock) {
    for (let depth = $pos.depth; depth > 0; depth -= 1) {
      if ($pos.node(depth).type === schema.nodes.codeBlock) {
        return true;
      }
    }
  }

  if (schema.marks.code) {
    const carriesCodeMark = [...$pos.marks(), ...($pos.nodeAfter?.marks ?? [])];
    if (carriesCodeMark.some((mark) => mark.type === schema.marks.code)) {
      return true;
    }
  }

  return false;
};

/** Reads the plugin state. */
export const getSmartTextReplacementState = (
  state: EditorState,
): SmartTextReplacementState =>
  (smartTextReplacementPluginKey.getState(state) as
    | SmartTextReplacementState
    | undefined) ?? initialReplacementState;

/** True while completions are suspended for this editor. */
export const isSmartTextReplacementDisabled = (
  state: EditorState,
  now = Date.now(),
): boolean => now < getSmartTextReplacementState(state).disabledUntil;

/** Whether the recorded correction still exists at its recorded position. */
const isCorrectionIntact = (
  doc: ProseMirrorNode,
  correction: SmartTextCorrection,
): boolean => {
  if (correction.kind === "glyph") {
    return (
      doc.textBetween(correction.from, correction.to, "\n", "\n") ===
      correction.replacement
    );
  }

  if (correction.kind === "statusIcon") {
    return (
      doc.nodeAt(correction.from)?.type.name === STATUS_ICON_NODE_NAME &&
      correction.to === correction.from + 1
    );
  }

  const node = doc.nodeAt(correction.from);
  return (
    node?.type.name === "horizontalRule" &&
    correction.to === correction.from + 1
  );
};

/**
 * Keeps a chip anchored across edits by remapping its range. Edits that
 * touch the corrected content itself invalidate the chip (and therefore
 * the undo target).
 */
const mapCorrection = (
  tr: Transaction,
  correction: SmartTextCorrection,
): SmartTextCorrection | null => {
  if (!tr.docChanged) return correction;

  const from = tr.mapping.map(correction.from, 1);
  const to = tr.mapping.map(correction.to, -1);
  if (to <= from) return null;

  const mapped: SmartTextCorrection = { ...correction, from, to };
  return isCorrectionIntact(tr.doc, mapped) ? mapped : null;
};

/**
 * Replaces an empty (or `--`/`–-`-only) paragraph at the start of a line
 * with a horizontal rule followed by an empty paragraph. Returns true when
 * the input was consumed.
 */
const tryInsertDivider = (
  view: EditorView,
  from: number,
  to: number,
  text: string,
): boolean => {
  const { state } = view;
  const $from = state.doc.resolve(from);

  if (!$from.parent.isTextblock || from !== $from.end()) return false;

  const lineStart = $from.start();
  const before = state.doc.textBetween(lineStart, from, "\n", "\n");
  const candidate = before + text;
  const isDivider =
    candidate === DIVIDER_PATTERN || candidate === EN_DASH_DIVIDER_PREFIX;
  if (!isDivider) return false;

  const hrType = state.schema.nodes.horizontalRule;
  const paragraphType = state.schema.nodes.paragraph;
  if (!hrType || !paragraphType) return false;

  const paragraphDepth = $from.depth;
  if (paragraphDepth < 1) return false;

  const paragraphStart = $from.before(paragraphDepth);
  const paragraphEnd = $from.after(paragraphDepth);
  const parent = $from.node(paragraphDepth - 1);
  const index = $from.index(paragraphDepth - 1);

  const rule = hrType.create();
  const trailing = paragraphType.create();
  if (!parent.canReplace(index, index + 1, Fragment.fromArray([rule, trailing]))) {
    return false;
  }

  const tr = state.tr.replaceWith(paragraphStart, paragraphEnd, [rule, trailing]);
  const correction: SmartTextCorrection = {
    kind: "divider",
    from: paragraphStart,
    to: paragraphStart + 1,
    pattern: DIVIDER_PATTERN,
    replacement: "",
    expiresAt: Date.now() + SMART_TEXT_REPLACEMENT_CHIP_MS,
  };
  // Put the caret in the fresh paragraph after the rule.
  tr.setSelection(TextSelection.create(tr.doc, paragraphStart + 2));
  tr.setMeta(META_KEY, {
    correction,
    canUndoWithBackspace: true,
  } satisfies SmartTextReplacementMeta);
  view.dispatch(tr);
  return true;
};

/**
 * Replaces a Confluence/Jira-style emoticon token (`(-)`, `(x)`,
 * `(/)`, `(i)`) immediately before the caret with an inline status-icon
 * node. Returns true when the input was consumed.
 */
const tryInsertStatusIcon = (
  view: EditorView,
  from: number,
  to: number,
  text: string,
): boolean => {
  const { state } = view;
  const iconType = state.schema.nodes[STATUS_ICON_NODE_NAME];
  if (!iconType) return false;

  const windowSize = maxStatusTokenLength();
  const textBefore = state.doc.textBetween(
    Math.max(0, from - windowSize),
    from,
    "\n",
    "\n",
  );
  const combined = textBefore + text;

  for (const rule of SMART_STATUS_ICON_RULES) {
    if (!combined.endsWith(rule.token)) continue;

    const charsInText = Math.min(rule.token.length, text.length);
    const charsInDoc = rule.token.length - charsInText;
    const keptText = text.slice(0, text.length - charsInText);
    const replaceFrom = from - charsInDoc;
    const iconFrom = replaceFrom + keptText.length;

    const content: ProseMirrorNode[] = [];
    if (keptText) content.push(state.schema.text(keptText));
    content.push(iconType.create({ kind: rule.kind }));

    const tr = state.tr.replaceWith(
      replaceFrom,
      to,
      Fragment.fromArray(content),
    );
    const correction: SmartTextCorrection = {
      kind: "statusIcon",
      from: iconFrom,
      to: iconFrom + 1,
      pattern: rule.token,
      replacement: "",
      expiresAt: Date.now() + SMART_TEXT_REPLACEMENT_CHIP_MS,
    };
    tr.setSelection(TextSelection.create(tr.doc, iconFrom + 1));
    tr.setMeta(META_KEY, {
      correction,
      canUndoWithBackspace: true,
    } satisfies SmartTextReplacementMeta);
    view.dispatch(tr);
    return true;
  }

  return false;
};

/** Restores the ASCII sequence for the current correction. */
export const undoSmartTextCorrection = (view: EditorView): boolean => {
  const state = view.state;
  const correction = getSmartTextReplacementState(state).correction;
  if (!correction || !isCorrectionIntact(state.doc, correction)) return false;

  const tr = state.tr;

  if (correction.kind === "glyph" || correction.kind === "statusIcon") {
    tr.insertText(correction.pattern, correction.from, correction.to);
  } else {
    const paragraphType = state.schema.nodes.paragraph;
    if (!paragraphType) return false;
    const text = correction.pattern
      ? state.schema.text(correction.pattern)
      : undefined;
    const paragraph = paragraphType.create(null, text);
    // The divider rule inserted an empty paragraph after the rule. If it
    // is still empty, remove it too so undo restores the original single
    // `---` line. If the user already typed there, keep their text.
    const trailing = state.doc.nodeAt(correction.to);
    const trailingIsEmpty =
      trailing?.type === paragraphType && trailing.content.size === 0;
    const undoTo = trailingIsEmpty
      ? correction.to + trailing.nodeSize
      : correction.to;
    tr.replaceWith(correction.from, undoTo, paragraph);
    tr.setSelection(
      TextSelection.create(tr.doc, correction.from + 1 + correction.pattern.length),
    );
  }

  tr.setMeta(META_KEY, {
    correction: null,
    canUndoWithBackspace: false,
  } satisfies SmartTextReplacementMeta);
  view.dispatch(tr);
  return true;
};

/**
 * Suspends all completions in this editor for `SMART_TEXT_REPLACEMENT_DISABLE_MS`
 * and dismisses the current chip.
 */
export const disableSmartTextReplacement = (
  view: EditorView,
  now = Date.now(),
): void => {
  const tr = view.state.tr;
  tr.setMeta(META_KEY, {
    correction: null,
    canUndoWithBackspace: false,
    disabledUntil: now + SMART_TEXT_REPLACEMENT_DISABLE_MS,
  } satisfies SmartTextReplacementMeta);
  view.dispatch(tr);
};

/** Dismisses the chip without touching the document. */
export const dismissSmartTextCorrection = (view: EditorView): void => {
  if (!getSmartTextReplacementState(view.state).correction) return;
  const tr = view.state.tr;
  tr.setMeta(META_KEY, {
    correction: null,
    canUndoWithBackspace: false,
  } satisfies SmartTextReplacementMeta);
  view.dispatch(tr);
};

export const SmartTextReplacement = Extension.create({
  name: "smartTextReplacement",

  addProseMirrorPlugins() {
    return [
      new Plugin<SmartTextReplacementState>({
        key: smartTextReplacementPluginKey,

        state: {
          init: () => initialReplacementState,
          apply(tr: Transaction, value: SmartTextReplacementState) {
            const meta = tr.getMeta(META_KEY) as
              | SmartTextReplacementMeta
              | undefined;

            if (meta !== undefined) {
              return {
                correction:
                  meta.correction !== undefined
                    ? meta.correction
                    : value.correction,
                canUndoWithBackspace:
                  meta.correction !== undefined
                    ? (meta.canUndoWithBackspace ?? false)
                    : (meta.canUndoWithBackspace ??
                      value.canUndoWithBackspace),
                disabledUntil:
                  meta.disabledUntil !== undefined
                    ? meta.disabledUntil
                    : value.disabledUntil,
              };
            }

            let correction = value.correction;
            if (correction) {
              correction = mapCorrection(tr, correction);
            }

            const canUndoWithBackspace =
              value.canUndoWithBackspace && !(tr.docChanged || tr.selectionSet)
                ? true
                : false;

            if (
              correction === value.correction &&
              canUndoWithBackspace === value.canUndoWithBackspace
            ) {
              return value;
            }

            return { ...value, correction, canUndoWithBackspace };
          },
        },

        props: {
          /**
           * Called by ProseMirror's input rules machinery *before* the
           * text is inserted. Returning false lets the default insertion
           * happen; returning true tells ProseMirror we handled it.
           *
           * We look at the last `maxRuleLength` characters of the
           * existing document immediately before `from`, append the
           * incoming `text`, and check whether the result ends with any
           * rule pattern. If it does, we replace the matched tail with
           * the rule's glyph in a single transaction.
           */
          handleTextInput(view, from, to, text) {
            // The chip's "disable 30s" button pauses every completion in
            // this editor, so the user can type literal ASCII freely.
            if (isSmartTextReplacementDisabled(view.state)) {
              return false;
            }

            // Code is literal by default: keep `--`, `---`, `->`, and
            // `=>` exactly as typed inside code blocks and inline code.
            if (isCodeContext(view.state, from)) {
              return false;
            }

            // Confluence/Jira-style emoticon tokens become inline icons.
            if (tryInsertStatusIcon(view, from, to, text)) {
              return true;
            }

            // `---` on a new line becomes a divider. This must run before
            // the glyph rules, and it accepts both the literal `---` and
            // the eager `–-` form left by the `--` -> en-dash rule.
            if (tryInsertDivider(view, from, to, text)) {
              return true;
            }

            const windowSize = maxRuleLength();
            const textBefore = view.state.doc.textBetween(
              Math.max(0, from - windowSize),
              from,
              "\n",
              "\n",
            );
            const combined = textBefore + text;

            for (const rule of smartReplacementRules) {
              if (!combined.endsWith(rule.pattern)) {
                continue;
              }

              // The pattern may straddle the boundary between the
              // existing document and the incoming `text`. Split it
              // into the chars we need to delete from the doc and the
              // chars we need to drop from `text`.
              const charsInText = Math.min(rule.pattern.length, text.length);
              const charsInDoc = rule.pattern.length - charsInText;

              // Replace `[from - charsInDoc, to]` with the kept prefix
              // of `text` followed by the glyph. insertText also places
              // the caret at the end of the inserted text, which is
              // where the user expects to be after the auto-replace.
              const keptText = text.slice(0, text.length - charsInText);
              const glyphFrom = from - charsInDoc + keptText.length;
              const tr = view.state.tr.insertText(
                keptText + rule.replacement,
                from - charsInDoc,
                to,
              );
              tr.setMeta(META_KEY, {
                correction: {
                  kind: "glyph",
                  from: glyphFrom,
                  to: glyphFrom + rule.replacement.length,
                  pattern: rule.pattern,
                  replacement: rule.replacement,
                  expiresAt: Date.now() + SMART_TEXT_REPLACEMENT_CHIP_MS,
                },
                canUndoWithBackspace: true,
              } satisfies SmartTextReplacementMeta);
              view.dispatch(tr);
              return true;
            }

            return false;
          },

          /**
           * Backspace immediately after an auto-substitution restores the
           * original ASCII sequence instead of deleting the glyph. The
           * chip state is cleared as well, so no stale undo affordance
           * remains above the text.
           */
          handleKeyDown(view, event) {
            if (event.key !== "Backspace") {
              return false;
            }

            const data = getSmartTextReplacementState(view.state);
            const correction = data.correction;
            if (!data.canUndoWithBackspace || !correction) {
              return false;
            }

            // Chips expire after a short while; after that Backspace is
            // ordinary deletion again.
            if (Date.now() >= correction.expiresAt) {
              return false;
            }

            const { selection } = view.state;

            if (correction.kind === "glyph" || correction.kind === "statusIcon") {
              if (!selection.empty || selection.from !== correction.to) {
                return false;
              }
              if (!isCorrectionIntact(view.state.doc, correction)) {
                return false;
              }

              const tr = view.state.tr.insertText(
                correction.pattern,
                correction.from,
                correction.to,
              );
              tr.setMeta(META_KEY, {
                correction: null,
                canUndoWithBackspace: false,
              } satisfies SmartTextReplacementMeta);
              view.dispatch(tr);
              return true;
            }

            // Divider: the caret sits in the empty paragraph after the
            // rule. Backspace restores the `---` line.
            const expectedCaret = correction.to + 1;
            if (!selection.empty || selection.from !== expectedCaret) {
              return false;
            }
            if (!isCorrectionIntact(view.state.doc, correction)) {
              return false;
            }
            return undoSmartTextCorrection(view);
          },
        },
      }),
    ];
  },
});
