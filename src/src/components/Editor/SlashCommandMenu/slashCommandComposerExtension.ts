import type { Editor } from "@tiptap/core";
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Theme } from "@mui/material/styles";
import {
  createSlashCommandArguments,
  type SlashCommand,
} from "../slashCommandTypes";
import { SlashCommandComposerController } from "../SlashCommandComposer";
import { slashMenuFloatingKey, slashMenuStateKey } from "./slashMenuState";

/** Active Discord-style argument composer. */
export interface SlashCommandComposerState {
  /** Document position of the slash that started the command. */
  from: number;
  /** Document position right after the canonical `/command` text. */
  to: number;
  controller: SlashCommandComposerController;
}

type SlashCommandComposerMeta =
  | { type: "open"; state: SlashCommandComposerState }
  | { type: "close" };

export const slashCommandComposerKey =
  new PluginKey<SlashCommandComposerState | null>("slashCommandComposer");

/**
 * Renders the argument composer as a widget decoration right after the
 * `/command` text, so the chips sit inline exactly where the user is
 * composing the command. The composer is ephemeral: it never becomes part
 * of the document (or collaboration state).
 */
export const SlashCommandComposerExtension = Extension.create({
  name: "slashCommandComposer",

  addProseMirrorPlugins() {
    return [
      new Plugin<SlashCommandComposerState | null>({
        key: slashCommandComposerKey,
        state: {
          init() {
            return null;
          },
          apply(tr, value) {
            const meta = tr.getMeta(slashCommandComposerKey) as
              | SlashCommandComposerMeta
              | undefined;
            if (meta) {
              return meta.type === "open" ? meta.state : null;
            }
            return value;
          },
        },
        props: {
          decorations(state) {
            const composer = slashCommandComposerKey.getState(state);
            if (!composer) {
              return null;
            }
            return DecorationSet.create(state.doc, [
              Decoration.widget(composer.to, composer.controller.element, {
                side: 1,
                key: "slash-command-composer",
              }),
            ]);
          },
        },
      }),
    ];
  },

  onDestroy() {
    const composer = slashCommandComposerKey.getState(this.editor.state);
    composer?.controller.dispose();
  },
});

/**
 * Opens the argument composer for a command that declares arguments.
 *
 * The typed query is replaced with the canonical `/command-id` text, the
 * slash menu is dismissed, and the composer widget is inserted after the
 * command name. Returns `false` when the command has no arguments or the
 * slash context is gone.
 */
export const openSlashCommandComposer = (
  editor: Editor,
  command: SlashCommand,
  theme?: Theme,
): boolean => {
  if (!command.arguments || command.arguments.length === 0) {
    return false;
  }
  const slashState = slashMenuStateKey.getState(editor.state);
  if (!slashState || slashState.dismissed) {
    return false;
  }
  const from = slashState.pos;
  const to = editor.state.selection.from;
  if (to < from + 1) {
    return false;
  }

  const commandText = `/${command.id}`;
  const replaceTr = editor.state.tr
    .insertText(commandText, from, to)
    .setMeta(slashMenuStateKey, { type: "dismiss" })
    .setMeta(slashMenuFloatingKey, "hide");
  editor.view.dispatch(replaceTr);

  const end = from + commandText.length;
  const controller = new SlashCommandComposerController(
    editor,
    command,
    end,
    theme,
    {
      onExecute: (values, omittedArguments) => {
        clearSlashCommandComposer(editor);
        void command.run(
          editor,
          createSlashCommandArguments(command, values, omittedArguments),
        );
      },
      onCancel: (reason) => {
        clearSlashCommandComposer(editor);
        if (reason === "dismiss") {
          // Explicitly backing out (Escape/Backspace) must return focus to
          // the editor. Clicking elsewhere already moved the selection.
          editor.chain().focus().setTextSelection(end).run();
        }
      },
    },
  );
  editor.view.dispatch(
    editor.state.tr.setMeta(slashCommandComposerKey, {
      type: "open",
      state: { from, to: end, controller },
    }),
  );
  return true;
};

/** Closes an open argument composer without changing the document text. */
export const clearSlashCommandComposer = (editor: Editor): void => {
  const composer = slashCommandComposerKey.getState(editor.state);
  if (!composer) {
    return;
  }
  composer.controller.dispose();
  editor.view.dispatch(
    editor.state.tr.setMeta(slashCommandComposerKey, { type: "close" }),
  );
};
