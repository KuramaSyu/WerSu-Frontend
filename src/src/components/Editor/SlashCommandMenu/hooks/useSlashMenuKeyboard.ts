import { useEffect } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Editor } from "@tiptap/core";
import type { Theme } from "@mui/material/styles";
import type { SlashCommand } from "../../slashCommandTypes";
import { activateSlashCommand } from "../slashCommandActions";
import { SlashMenuKeyboardController } from "../keyboard/SlashMenuKeyboardController";
import type { SlashCommandRegistry } from "../slashCommandRegistry";

export interface UseSlashMenuKeyboardParams {
  editor: Editor;
  enabled: boolean;
  theme: Theme;
  registry: SlashCommandRegistry;
  selectedIndex: number;
  setSelectedIndex: Dispatch<SetStateAction<number>>;
}

/**
 * Wires the slash menu's arrow-key navigation and Enter/Tab/Escape
 * activation handlers to the editor/document.
 */
export const useSlashMenuKeyboard = ({
  editor,
  enabled,
  theme,
  registry,
  selectedIndex,
  setSelectedIndex,
}: UseSlashMenuKeyboardParams): void => {
  useEffect(() => {
    if (!editor?.view || editor.isDestroyed) {
      return;
    }
    const controller = new SlashMenuKeyboardController({
      editor,
      isEnabled: () => enabled,
      getSelectedIndex: () => selectedIndex,
      getMatchingCommands: (currentEditor: Editor) =>
        registry.getMatchingCommands(currentEditor),
      onSelectedIndexChange: setSelectedIndex,
      onActivate: (command: SlashCommand) => {
        activateSlashCommand(editor, command, theme);
      },
    });

    return controller.attach();
  }, [editor, enabled, registry, selectedIndex, setSelectedIndex, theme]);
};
