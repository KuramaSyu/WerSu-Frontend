import type { Editor } from "@tiptap/core";
import { slashMenuStateKey } from "./slashMenuState";

export interface TextRange {
  from: number;
  to: number;
}

/**
 * Document-level helpers for the typed slash command: locating the
 * command/paragraph ranges, reading the typed query, and removing the
 * command text when a command executes.
 */
export class SlashCommandDocument {
  constructor(private readonly editor: Editor) {}

  /** Range of the current paragraph (the slash line). */
  getCurrentParagraphRange(): TextRange {
    const { $from } = this.editor.state.selection;
    const from = $from.start();
    const to = from + $from.parent.content.size;
    return { from, to };
  }

  /**
   * Fallback for content that already contains a slash command but has no
   * recorded slash state (pasted content, unit-test fixtures).
   *
   * Only a slash that is the first non-whitespace character of its text
   * block counts as a command, and the query may not contain whitespace.
   * Without these guards a code block whose content merely *starts* with a
   * slash (`// comment`, a path, or a JSX closing tag like `</Modal>`) would
   * open the menu from any caret position, because the old check only looked
   * at the beginning of the block.
   */
  getFallbackSlashRange(): TextRange | null {
    const { selection, doc } = this.editor.state;
    const { from: paragraphFrom } = this.getCurrentParagraphRange();
    const textBeforeCaret = doc.textBetween(paragraphFrom, selection.from);
    const commandStart = textBeforeCaret.lastIndexOf("/");
    if (commandStart === -1) {
      return null;
    }
    // The slash must be the block's first non-whitespace character: only
    // whitespace may precede it. Everything else (`//`, `a / b`, `</Modal>`)
    // is ordinary content, not a command.
    if (textBeforeCaret.slice(0, commandStart).trim().length > 0) {
      return null;
    }
    // A command query is a single word; whitespace ends the context.
    if (/\s/.test(textBeforeCaret.slice(commandStart + 1))) {
      return null;
    }
    return { from: paragraphFrom + commandStart, to: selection.from };
  }

  getSlashCommandRange(): TextRange | null {
    const { selection, doc } = this.editor.state;
    const slashState = slashMenuStateKey.getState(this.editor.state);
    if (slashState) {
      try {
        const $slash = doc.resolve(slashState.pos);
        const $cursor = selection.$from;
        if (
          $slash.parent !== $cursor.parent ||
          selection.from < slashState.pos + 1 ||
          selection.to < slashState.pos + 1
        ) {
          return null;
        }
        return { from: slashState.pos, to: selection.from };
      } catch {
        return null;
      }
    }

    // Fallback for content that already starts with a slash command and has
    // no recorded slash state, such as pasted content or unit-test fixtures.
    return this.getFallbackSlashRange();
  }

  /** Raw text the user has typed after "/". */
  getRawQuery(): string {
    const { selection, doc } = this.editor.state;

    // Prefer the slash state set by the SlashMenuStateExtension when
    // the user typed "/" — this allows the menu to open mid-paragraph
    // and gives a stable anchor that survives further typing.
    const slashState = slashMenuStateKey.getState(this.editor.state);
    if (slashState) {
      // A dismissed menu (ESC, space, bare "-") must not expose a query,
      // even when the block still starts with the typed "/".
      if (slashState.dismissed) {
        return "";
      }
      try {
        const $slash = doc.resolve(slashState.pos);
        const $cursor = selection.$from;
        // The slash and caret must be in the same text block. Structured
        // editor contexts (lists, tables, and code blocks) remain supported.
        if ($slash.parent !== $cursor.parent) {
          return "";
        }
        // The selection must start at or after the query's first character.
        // This still prevents a stale menu from appearing after navigating
        // elsewhere, even when the selection spans text.
        if (
          selection.from < slashState.pos + 1 ||
          selection.to < slashState.pos + 1
        ) {
          return "";
        }
        return doc.textBetween(slashState.pos + 1, selection.from);
      } catch {
        return "";
      }
    }

    // Fallback for content that already starts with a slash command and has
    // no recorded slash state, such as pasted content or unit-test fixtures.
    const fallbackRange = this.getFallbackSlashRange();
    if (!fallbackRange) {
      return "";
    }
    console.warn(
      "[slash-query] no slash state found, falling back to text search (this is expected for pasted content and unit tests)",
    );
    return doc.textBetween(fallbackRange.from + 1, selection.from);
  }

  /** The command word typed after "/", trimmed and lowercased. */
  getQuery(): string {
    return this.getRawQuery().trim().toLowerCase();
  }

  /** Removes the entire current paragraph before applying a block command. */
  clearLine(): void {
    const range = this.getCurrentParagraphRange();
    this.editor.chain().focus().deleteRange(range).run();
    // Also clear the slash menu state so the floating menu closes.
    const tr = this.editor.state.tr.setMeta(slashMenuStateKey, {
      type: "clear",
    });
    this.editor.view.dispatch(tr);
  }

  /** Removes only the typed slash command and preserves surrounding text. */
  clearCommand(): void {
    const range = this.getSlashCommandRange();
    if (!range) {
      return;
    }

    this.editor.chain().focus().deleteRange(range).run();
    const tr = this.editor.state.tr.setMeta(slashMenuStateKey, {
      type: "clear",
    });
    this.editor.view.dispatch(tr);
  }
}

/** Removes the entire current paragraph before applying a block command. */
export const clearSlashLine = (editor: Editor): void => {
  new SlashCommandDocument(editor).clearLine();
};

/** Removes only the typed slash command and preserves surrounding text. */
export const clearSlashCommand = (editor: Editor): void => {
  new SlashCommandDocument(editor).clearCommand();
};
