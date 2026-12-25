import type { Editor } from "@tiptap/core";
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

// Tracks the position of the last "/" the user typed so the slash menu
// can open mid-paragraph, not only on an empty line. Stored as plugin
// state on the editor. `dismissed` is set when the user explicitly
// closes the menu (ESC) or types a character that ends the command
// context (whitespace / a bare "-"); the state is kept (instead of
// cleared) so the text-based fallback in `isSlashCommandContext` cannot
// re-open the menu behind the user's back. Cleared when a command runs.
export type SlashMenuState = { pos: number; dismissed: boolean } | null;

export type SlashMenuMeta =
  | { type: "set"; pos: number }
  | { type: "dismiss" }
  | { type: "clear" };

export const slashMenuStateKey = new PluginKey<SlashMenuState>(
  "slashMenuState",
);

// `@tiptap/react`'s FloatingMenu only re-runs `shouldShow` on transactions
// that change the document or selection, so a meta-only dismissal (ESC)
// would not hide it. The floating-menu plugin listens on every transaction
// for this key with the string value "hide", so we pass the same key to
// `<FloatingMenu pluginKey={...}>` and reuse it to force a hide.
export const slashMenuFloatingKey = new PluginKey("slashMenuFloating");

/** Dismisses the slash menu and forces the floating menu to hide. */
export const dismissSlashMenu = (view: EditorView): void => {
  const tr = view.state.tr
    .setMeta(slashMenuStateKey, { type: "dismiss" })
    .setMeta(slashMenuFloatingKey, "hide");
  view.dispatch(tr);
};

// Tiptap extension: register alongside the other editor extensions so the
// slash menu state lives on the editor regardless of which React component
// is currently rendering.
export const SlashMenuStateExtension = Extension.create({
  name: "slashMenuState",

  addProseMirrorPlugins() {
    return [
      new Plugin<SlashMenuState>({
        key: slashMenuStateKey,
        state: {
          init() {
            return null;
          },
          apply(tr, value) {
            // Explicit set/clear via tr.setMeta wins over any inherited value.
            const meta = tr.getMeta(slashMenuStateKey) as
              | SlashMenuMeta
              | undefined;
            if (meta) {
              if (meta.type === "set") {
                return { pos: meta.pos, dismissed: false };
              }
              if (meta.type === "dismiss") {
                return value ? { ...value, dismissed: true } : null;
              }
              if (meta.type === "clear") {
                return null;
              }
            }

            // Clicking/moving away from the partial slash command turns it
            // into plain text. Dismiss the state permanently so returning
            // the caret to `/quo` cannot re-open the menu behind the user.
            if (value && !value.dismissed) {
              const $slash = tr.doc.resolve(value.pos);
              const $cursor = tr.selection.$from;
              if (
                $slash.parent !== $cursor.parent ||
                tr.selection.from < value.pos + 1
              ) {
                return { ...value, dismissed: true };
              }
            }
            return value;
          },
        },
        props: {
          // Detect "/" typed by the user and remember where it landed so
          // the menu can keep filtering as more characters are typed
          // after it.
          handleTextInput(view, from, to, text) {
            const slashIdx = text.indexOf("/");
            if (slashIdx !== -1) {
              const slashPos = from + slashIdx;
              const tr = view.state.tr.setMeta(slashMenuStateKey, {
                type: "set",
                pos: slashPos,
              });
              view.dispatch(tr);
              return false;
            }

            // Closing the menu without deleting the typed "/".
            //   - whitespace ends the command word (e.g. "/bold "),
            //   - a bare "-" directly after the slash is not a command
            //     trigger, so it must not open / keep the menu.
            const existing = slashMenuStateKey.getState(view.state);
            if (existing && !existing.dismissed && from >= existing.pos + 1) {
              const isWhitespace = /\s/.test(text);
              const query = view.state.doc.textBetween(
                existing.pos + 1,
                from,
                "\n",
                "\n",
              );
              const isBareHyphen = query.length === 0 && text.includes("-");
              if (isWhitespace || isBareHyphen) {
                dismissSlashMenu(view);
              }
            }
            return false;
          },
          // Clicking outside the editor also turns the partial command
          // into plain text. The blur can happen without a selection
          // transaction, so dismiss explicitly.
          handleDOMEvents: {
            blur(view) {
              const existing = slashMenuStateKey.getState(view.state);
              if (existing && !existing.dismissed) {
                dismissSlashMenu(view);
              }
              return false;
            },
          },
          // ESC closes the slash menu without removing the typed "/".
          // We don't preventDefault so other handlers can still react
          // to the keypress.
          handleKeyDown(view, event) {
            if (event.key === "Escape") {
              const existing = slashMenuStateKey.getState(view.state);
              if (existing && !existing.dismissed) {
                dismissSlashMenu(view);
              }
            }
            return false;
          },
        },
      }),
    ];
  },
});

/**
 * Test / programmatic hook: directly set or clear the slash menu state.
 * Production code does not need this — the plugin's handleTextInput
 * handles live typing. Useful for unit tests that want to assert on
 * menu behavior without going through the input event.
 */
export const setSlashMenuState = (
  editor: Editor,
  pos: number | null,
): void => {
  const meta: SlashMenuMeta =
    pos === null ? { type: "clear" } : { type: "set", pos };
  const tr = editor.state.tr.setMeta(slashMenuStateKey, meta);
  editor.view.dispatch(tr);
};
