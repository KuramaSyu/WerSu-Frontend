import type { Editor } from "@tiptap/core";
import type { Theme } from "@mui/material/styles";
import {
  EMPTY_SLASH_COMMAND_ARGUMENTS,
  type SlashCommand,
} from "../slashCommandTypes";
import {
  openSlashCommandComposer,
} from "./slashCommandComposerExtension";
import { SlashCommandDocument } from "./slashCommandDocument";
import { SlashCommandRegistry } from "./slashCommandRegistry";
import { slashMenuStateKey } from "./slashMenuState";

/**
 * Determines whether a slash command query is currently reachable.
 *
 * Commands are intentionally allowed in tables, lists, code blocks, and
 * with text selected. The only validity checks are that the slash and
 * caret/selection are in the same text block and that the query can be
 * read from the document.
 *
 * @param editor The ProseMirror editor instance to check
 * @returns `true` if slash commands can be displayed, `false` otherwise
 */
export function isSlashCommandContext(editor: Editor): boolean {
  const { selection, doc } = editor.state;
  const slashState = slashMenuStateKey.getState(editor.state);

  if (slashState) {
    // Explicitly dismissed (ESC / space / bare "-"): stay hidden until
    // the next "/" re-arms the menu, even though the block still starts
    // with a "/" that the fallback below would otherwise match.
    if (slashState.dismissed) {
      return false;
    }
    try {
      const $slash = doc.resolve(slashState.pos);
      const $cursor = selection.$from;
      if (
        $slash.parent !== $cursor.parent ||
        selection.from < slashState.pos + 1 ||
        selection.to < slashState.pos + 1
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  // Fallback for content that already starts with a slash command and has
  // no recorded slash state, such as pasted content or unit-test fixtures.
  return new SlashCommandDocument(editor).getFallbackSlashRange() !== null;
}

/**
 * Runs a command, or opens its argument composer when it declares
 * arguments. Shared by the menu keyboard/mouse handlers and
 * `runBestSlashCommand`.
 */
export function activateSlashCommand(
  editor: Editor,
  command: SlashCommand,
  theme?: Theme,
): boolean {
  if (command.arguments && command.arguments.length > 0) {
    return openSlashCommandComposer(editor, command, theme);
  }
  void command.run(editor, EMPTY_SLASH_COMMAND_ARGUMENTS);
  return true;
}

/**
 * Executes the best matching slash command for the current editor context, if any.
 * Usually executed when the user presses Enter or selects it
 * @param editor
 * @returns `true` if a command was executed, `false` otherwise
 */
export function runBestSlashCommand(editor: Editor): boolean {
  if (!isSlashCommandContext(editor)) {
    return false;
  }
  // Used for keyboard confirmation: Enter activates the top-ranked command.
  const bestCommand = new SlashCommandRegistry().getBestCommand(editor);
  if (!bestCommand) {
    return false;
  }

  return activateSlashCommand(editor, bestCommand);
}

/**
 * Whether an ArrowUp/ArrowDown keypress should be consumed by the slash
 * command menu. The menu may only steal the arrow keys while it is
 * actually open; otherwise the keys must fall through to ProseMirror's
 * default caret movement (including inside code blocks).
 *
 * Exported as a pure predicate so the guard can be regression-tested
 * without mounting the `FloatingMenu` render tree.
 */
export function shouldHandleSlashMenuArrowKey(
  editor: Editor,
  enabled: boolean,
): boolean {
  return enabled && editor.isEditable && isSlashCommandContext(editor);
}
