// Obsidian-style callouts on top of the regular blockquote node.
//
// The editor understands the three common callout dialects and remembers
// which one a note used:
//
//   > [!info] Title          Obsidian / GitHub alert
//   !!! info "Title"         MkDocs Material admonition
//   :::info Title            Docusaurus admonition
//
// A `+` / `-` directly after an Obsidian marker makes the callout foldable
// (`+` = open by default, `-` = collapsed by default):
//
//   > [!warning]- Hidden until clicked
//   > Body text
//
// Folding only exists in the Obsidian dialect. A folding change on a
// GitHub/MkDocs/Docusaurus callout converts it to the Obsidian form, which
// is also the default when a callout is created from the Tiptap editor.
// Other edits keep the original dialect so a note written with `:::` or
// `!!!` round-trips unchanged.
//
// The schema/parser layer stays MUI-free so the markdown round-trip tests
// can import it without pulling in React or the theme. The live editor adds
// the interactive header/toggle via `View/CustomBlockquote.tsx`.

import { Blockquote } from "@tiptap/extension-blockquote";
import {
  mergeAttributes,
  type JSONContent,
  type MarkdownParseHelpers,
  type MarkdownParseResult,
  type MarkdownRendererHelpers,
  type MarkdownToken,
} from "@tiptap/core";

export const CALLOUT_KINDS = [
  "note",
  "abstract",
  "info",
  "todo",
  "tip",
  "success",
  "question",
  "important",
  "warning",
  "failure",
  "danger",
  "bug",
  "example",
  "quote",
] as const;

export type CalloutKind = (typeof CALLOUT_KINDS)[number];

export const CALLOUT_FOLDS = ["none", "open", "closed"] as const;
export type CalloutFold = (typeof CALLOUT_FOLDS)[number];

export const CALLOUT_VARIANTS = [
  "obsidian",
  "github",
  "mkdocs",
  "docusaurus",
] as const;
export type CalloutVariant = (typeof CALLOUT_VARIANTS)[number];

/** Dialect used for callouts created by the editor itself. */
export const DEFAULT_CALLOUT_VARIANT: CalloutVariant = "obsidian";

/** Display labels used by the live callout header and formatting panel. */
export const CALLOUT_LABELS: Record<CalloutKind, string> = {
  note: "Note",
  abstract: "Abstract",
  info: "Info",
  todo: "Todo",
  tip: "Tip",
  success: "Success",
  question: "Question",
  important: "Important",
  warning: "Warning",
  failure: "Failure",
  danger: "Danger",
  bug: "Bug",
  example: "Example",
  quote: "Quote",
};

/**
 * Material-style icon paths used as CSS masks. Keeping them here means the
 * static CSS, Markdown-rendered callouts, and the live header all share the
 * same glyph set without shipping an SVG sprite.
 */
export const CALLOUT_ICON_PATHS: Record<CalloutKind, string> = {
  note: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
  abstract:
    "M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z",
  info: "M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z",
  todo: "M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z",
  tip: "M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z",
  success:
    "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z",
  question:
    "M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z",
  important:
    "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
  warning: "M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z",
  failure:
    "M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z",
  danger:
    "M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z",
  bug: "M20 8h-2.81c-.45-.78-1.07-1.45-1.82-1.96L17 4.41 15.59 3l-2.17 2.17C12.96 5.06 12.49 5 12 5c-.49 0-.96.06-1.41.17L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8zm-6 8h-4v-2h4v2zm0-4h-4v-2h4v2z",
  example:
    "M2 17h2v.5H3v1h1v.5H2v1h3v-4H2v1zm1-9h1V4H2v1h1v3zm-1 3h1.8L2 13.1v.9h3v-1H3.2L5 10.9V10H2v1zm5-6v2h14V5H7zm0 14h14v-2H7v2zm0-6h14v-2H7v2z",
  quote: "M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z",
};

/** CSS `mask-image` value that paints the kind's glyph in the current colour. */
export const calloutIconMask = (kind: CalloutKind): string => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='white' d='${CALLOUT_ICON_PATHS[kind]}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

// Obsidian accepts the canonical kinds case-insensitively and several
// GitHub/MkDocs aliases are useful when pasting existing notes.
const CALLOUT_ALIASES: Record<string, CalloutKind> = {
  note: "note",
  abstract: "abstract",
  summary: "abstract",
  tldr: "abstract",
  info: "info",
  todo: "todo",
  tip: "tip",
  hint: "tip",
  important: "important",
  success: "success",
  check: "success",
  done: "success",
  question: "question",
  help: "question",
  faq: "question",
  warning: "warning",
  warn: "warning",
  attention: "warning",
  caution: "danger",
  failure: "failure",
  fail: "failure",
  missing: "failure",
  danger: "danger",
  error: "danger",
  bug: "bug",
  example: "example",
  quote: "quote",
  cite: "quote",
};

export const normalizeCalloutKind = (value: unknown): CalloutKind | null => {
  if (value === null || value === undefined) {
    return null;
  }
  const key = String(value).trim().toLowerCase();
  return CALLOUT_ALIASES[key] ?? null;
};

export const normalizeCalloutFold = (value: unknown): CalloutFold => {
  const key = String(value ?? "").trim().toLowerCase();
  return CALLOUT_FOLDS.includes(key as CalloutFold)
    ? (key as CalloutFold)
    : "none";
};

export const normalizeCalloutVariant = (value: unknown): CalloutVariant => {
  const key = String(value ?? "").trim().toLowerCase();
  return CALLOUT_VARIANTS.includes(key as CalloutVariant)
    ? (key as CalloutVariant)
    : DEFAULT_CALLOUT_VARIANT;
};

// GitHub alerts only define these five labels. Any other kind needs the
// Obsidian dialect when the variant is github.
const GITHUB_LABELS: Partial<Record<CalloutKind, string>> = {
  note: "NOTE",
  tip: "TIP",
  important: "IMPORTANT",
  warning: "WARNING",
  danger: "CAUTION",
};

/**
 * Return the label to write for a kind in a given dialect, or null when the
 * dialect cannot represent that kind and the callout must be converted.
 */
export const labelForCalloutVariant = (
  variant: CalloutVariant,
  kind: CalloutKind,
): string | null => {
  if (variant === "github") {
    return GITHUB_LABELS[kind] ?? null;
  }
  return kind;
};

export interface ParsedCalloutMarker {
  kind: CalloutKind;
  fold: CalloutFold;
  title: string;
  variant: CalloutVariant;
  label: string;
}

/** Parse the first line of a quoted callout (`[!info]- Title`). */
export const parseCalloutMarker = (
  line: string,
): ParsedCalloutMarker | null => {
  const match = /^\[!([A-Za-z][\w-]*)\]([+-]?)(?:\s+(.*))?$/.exec(line.trim());
  if (!match) {
    return null;
  }
  const kind = normalizeCalloutKind(match[1]);
  if (!kind) {
    return null;
  }

  const label = match[1];
  const fold: CalloutFold =
    match[2] === "+" ? "open" : match[2] === "-" ? "closed" : "none";

  // GitHub alerts are conventionally uppercase; mixed/lowercase markers
  // stay in the Obsidian dialect so their exact label round-trips.
  const isGithubStyle =
    fold === "none" && label === label.toUpperCase() && label.length > 1;

  return {
    kind,
    fold,
    title: (match[3] ?? "").trim(),
    variant: isGithubStyle ? "github" : "obsidian",
    label,
  };
};

/** Serialise a quoted callout header back to its marker line. */
export const calloutMarker = (
  kind: CalloutKind,
  fold: CalloutFold,
  title: string,
  variant: CalloutVariant = "obsidian",
  label = "",
): string => {
  const effectiveVariant =
    variant === "github" && fold !== "none" ? "obsidian" : variant;
  const cleanLabel =
    label && normalizeCalloutKind(label) === kind
      ? label
      : effectiveVariant === "github"
        ? (GITHUB_LABELS[kind] ?? kind)
        : kind;
  const foldSuffix = fold === "open" ? "+" : fold === "closed" ? "-" : "";
  const cleanTitle = title.replace(/\s*\r?\n\s*/g, " ").trim();
  return `[!${cleanLabel}]${foldSuffix}${cleanTitle ? ` ${cleanTitle}` : ""}`;
};

function renderQuotedChildren(
  node: JSONContent,
  helpers: MarkdownRendererHelpers,
  markerLine?: string,
): string {
  const result: string[] = [];
  const content = node.content ?? [];

  content.forEach((child, index) => {
    const rendered =
      helpers.renderChild?.(child, index) ??
      helpers.renderChildren([child]);
    const lines = rendered
      .split("\n")
      .map((line) => (line.trim() === "" ? ">" : `> ${line}`));

    if (index === 0 && markerLine) {
      result.push([`> ${markerLine}`, lines.join("\n")].join("\n"));
    } else {
      result.push(lines.join("\n"));
    }
  });

  if (markerLine && content.length === 0) {
    return `> ${markerLine}`;
  }

  return result.join("\n>\n");
}

function renderUnquotedBody(
  node: JSONContent,
  helpers: MarkdownRendererHelpers,
): string {
  return (node.content ?? [])
    .map(
      (child, index) =>
        helpers.renderChild?.(child, index) ??
        helpers.renderChildren([child]),
    )
    .join("\n\n");
}

const FENCE_START_PATTERN = /(?:^|\n) {0,3}(?:::[A-Za-z]|!!!\s+[A-Za-z])/;

function findCalloutFenceIndex(source: string): number {
  const match = FENCE_START_PATTERN.exec(source);
  if (!match) {
    return -1;
  }
  return match.index + (source[match.index] === "\n" ? 1 : 0);
}

function indentMkdocsBody(body: string): string {
  return body
    .split("\n")
    .map((line) => (line ? `    ${line}` : ""))
    .join("\n");
}

interface FenceTokenizerHelpers {
  blockTokens: (src: string) => MarkdownToken[];
}

function tokenizeCalloutFence(
  src: string,
  _tokens: MarkdownToken[],
  helpers: FenceTokenizerHelpers,
): MarkdownToken | undefined {
  const lines = src.split(/\r?\n/);
  const firstLine = lines[0] ?? "";

  const mkdocsMatch =
    /^ {0,3}!!!\s+([A-Za-z][\w-]*)(?:\s+"((?:[^"\\]|\\.)*)")?\s*$/.exec(
      firstLine,
    );
  if (mkdocsMatch) {
    const label = mkdocsMatch[1];
    const kind = normalizeCalloutKind(label);
    if (!kind) {
      return undefined;
    }

    const bodyLines: string[] = [];
    let end = 1;
    while (end < lines.length) {
      const line = lines[end];
      if (line.trim() === "") {
        let next = end + 1;
        while (next < lines.length && lines[next].trim() === "") {
          next += 1;
        }
        if (next < lines.length && /^(?: {4}|\t)/.test(lines[next])) {
          bodyLines.push(...Array<string>(next - end).fill(""));
          end = next;
          continue;
        }
        break;
      }
      const indented = /^(?: {4}|\t)(.*)$/.exec(line);
      if (!indented) {
        break;
      }
      bodyLines.push(indented[1]);
      end += 1;
    }

    const body = bodyLines.join("\n").trim();
    return {
      type: "blockquote",
      raw: lines.slice(0, end).join("\n"),
      tokens: body ? helpers.blockTokens(`${body}\n`) : [],
      calloutVariant: "mkdocs",
      calloutLabel: label,
      calloutTitle: (mkdocsMatch[2] ?? "").replace(/\\(["\\])/g, "$1"),
      calloutFold: "none",
      calloutKind: kind,
    } as MarkdownToken;
  }

  const docusaurusMatch =
    /^ {0,3}:::([A-Za-z][\w-]*)(?:\[([^\]]*)\])?(?:\s+(.*))?\s*$/.exec(
      firstLine,
    );
  if (!docusaurusMatch) {
    return undefined;
  }

  const label = docusaurusMatch[1];
  const kind = normalizeCalloutKind(label);
  if (!kind) {
    return undefined;
  }

  const close = lines.findIndex(
    (line, index) => index > 0 && /^ {0,3}:::\s*$/.test(line),
  );
  if (close === -1) {
    return undefined;
  }

  const body = lines.slice(1, close).join("\n").trim();
  return {
    type: "blockquote",
    raw: lines.slice(0, close + 1).join("\n"),
    tokens: body ? helpers.blockTokens(`${body}\n`) : [],
    calloutVariant: "docusaurus",
    calloutLabel: label,
    calloutTitle: (docusaurusMatch[2] ?? docusaurusMatch[3] ?? "").trim(),
    calloutFold: "none",
    calloutKind: kind,
  } as MarkdownToken;
}

export const CustomBlockquote = Blockquote.extend({
  addAttributes() {
    return {
      callout: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          normalizeCalloutKind(element.getAttribute("data-callout")),
      },
      calloutTitle: {
        default: "",
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-callout-title") ?? "",
      },
      calloutFold: {
        default: "none",
        parseHTML: (element: HTMLElement) =>
          normalizeCalloutFold(element.getAttribute("data-callout-fold")),
      },
      calloutVariant: {
        default: DEFAULT_CALLOUT_VARIANT,
        parseHTML: (element: HTMLElement) =>
          normalizeCalloutVariant(
            element.getAttribute("data-callout-variant"),
          ),
      },
      calloutLabel: {
        default: "",
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-callout-label") ?? "",
      },
    };
  },

  markdownTokenizer: {
    name: "calloutFence",
    level: "block" as const,
    start: findCalloutFenceIndex,
    tokenize: tokenizeCalloutFence,
  },

  renderHTML({ node, HTMLAttributes }) {
    const kind = normalizeCalloutKind(node.attrs.callout);
    const htmlAttributes = mergeAttributes(
      this.options.HTMLAttributes,
      HTMLAttributes,
    ) as Record<string, unknown>;

    // The attrs are represented by data-* attributes on the DOM so pasted
    // HTML and the static styles can detect callouts without knowing the
    // Tiptap attribute names.
    delete htmlAttributes.callout;
    delete htmlAttributes.calloutTitle;
    delete htmlAttributes.calloutFold;
    delete htmlAttributes.calloutVariant;
    delete htmlAttributes.calloutLabel;

    if (!kind) {
      return ["blockquote", htmlAttributes, 0];
    }

    const title = String(node.attrs.calloutTitle ?? "").trim();
    const label = String(node.attrs.calloutLabel ?? "").trim();
    return [
      "blockquote",
      mergeAttributes(htmlAttributes, {
        "data-callout": kind,
        "data-callout-variant": normalizeCalloutVariant(
          node.attrs.calloutVariant,
        ),
        ...(label ? { "data-callout-label": label } : {}),
        ...(title ? { "data-callout-title": title } : {}),
        "data-callout-fold": normalizeCalloutFold(node.attrs.calloutFold),
      }),
      0,
    ];
  },

  parseMarkdown: (
    token: MarkdownToken,
    helpers: MarkdownParseHelpers,
  ): MarkdownParseResult => {
    const parseBlockChildren =
      helpers.parseBlockChildren ?? helpers.parseChildren;

    const tokenVariant = token.calloutVariant as unknown;
    if (tokenVariant !== undefined) {
      const kind = normalizeCalloutKind(token.calloutKind ?? token.calloutLabel);
      if (!kind) {
        return null as unknown as MarkdownParseResult;
      }
      return {
        type: "blockquote",
        attrs: {
          callout: kind,
          calloutTitle: String(token.calloutTitle ?? ""),
          calloutFold: normalizeCalloutFold(token.calloutFold),
          calloutVariant: normalizeCalloutVariant(tokenVariant),
          calloutLabel: String(token.calloutLabel ?? kind),
        },
        content: parseBlockChildren((token.tokens ?? []) as MarkdownToken[]),
      } as JSONContent;
    }

    const tokens = (token.tokens ?? []) as MarkdownToken[];
    const first = tokens[0];

    let marker: ParsedCalloutMarker | null = null;
    let bodyInline: JSONContent[] = [];
    let bodyTokens = tokens;

    if (first?.type === "paragraph") {
      const raw = String(first.raw ?? first.text ?? "");
      const newlineIndex = raw.search(/\r?\n/);
      const firstLine =
        newlineIndex === -1 ? raw : raw.slice(0, newlineIndex);
      const parsed = parseCalloutMarker(firstLine);

      if (parsed) {
        marker = parsed;
        bodyTokens = tokens.slice(1);
        const rest =
          newlineIndex === -1
            ? ""
            : raw.slice(newlineIndex).replace(/^\r?\n/, "");
        if (rest.trim()) {
          const inlineTokens = helpers.tokenizeInline
            ? helpers.tokenizeInline(rest)
            : [{ type: "text", raw: rest, text: rest } as MarkdownToken];
          bodyInline = helpers.parseInline(inlineTokens);
        }
      }
    }

    const content = marker
      ? [
          ...(bodyInline.length > 0
            ? [{ type: "paragraph", content: bodyInline }]
            : []),
          ...parseBlockChildren(bodyTokens),
        ]
      : parseBlockChildren(tokens);

    return {
      type: "blockquote",
      attrs: marker
        ? {
            callout: marker.kind,
            calloutTitle: marker.title,
            calloutFold: marker.fold,
            calloutVariant: marker.variant,
            calloutLabel: marker.label,
          }
        : undefined,
      content,
    } as JSONContent;
  },

  renderMarkdown: (
    node: JSONContent,
    helpers: MarkdownRendererHelpers,
  ): string => {
    const kind = normalizeCalloutKind(node.attrs?.callout);
    if (!kind) {
      return renderQuotedChildren(node, helpers);
    }

    const fold = normalizeCalloutFold(node.attrs?.calloutFold);
    const title = String(node.attrs?.calloutTitle ?? "");
    const label = String(node.attrs?.calloutLabel ?? "");
    const variant = normalizeCalloutVariant(node.attrs?.calloutVariant);
    // Folding is Obsidian-only. Defensively serialise an inconsistent
    // fence callout with a fold as Obsidian instead of dropping the fold.
    const effectiveVariant =
      variant !== "obsidian" && fold !== "none" ? "obsidian" : variant;

    if (effectiveVariant === "mkdocs") {
      const titlePart = title ? ` "${title.replace(/"/g, '\\"')}"` : "";
      const body = renderUnquotedBody(node, helpers);
      return [`!!! ${label || kind}${titlePart}`, indentMkdocsBody(body)]
        .filter((part) => part !== "")
        .join("\n");
    }

    if (effectiveVariant === "docusaurus") {
      const body = renderUnquotedBody(node, helpers);
      return [
        `:::${label || kind}${title ? ` ${title}` : ""}`,
        body,
        ":::",
      ]
        .filter((part) => part !== "")
        .join("\n");
    }

    return renderQuotedChildren(
      node,
      helpers,
      calloutMarker(kind, fold, title, effectiveVariant, label),
    );
  },
});
