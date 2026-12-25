import type { Editor } from "@tiptap/core";
import type { SlashCommand } from "../slashCommandTypes";

export interface SlashCommandMenuProps {
  editor: Editor;
  enabled?: boolean;
  /**
   * Commands injected by the parent component (e.g. commands that need
   * access to React hooks like `useDialog()`). Concatenated with the
   * built-in static command set; user-typed `/` queries search both.
   */
  extraCommands?: SlashCommand[];
}

export interface DisplayedSlashCommand {
  command: SlashCommand;
  commandName: string;
}
