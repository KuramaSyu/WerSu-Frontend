import { FloatingMenu } from "@tiptap/react/menus";
import { useTheme } from "@mui/material/styles";
import { activateSlashCommand, isSlashCommandContext } from "../slashCommandActions";
import { useSelectedItemScroll } from "../hooks/useSelectedItemScroll";
import { useSlashCommandMenuState } from "../hooks/useSlashCommandMenuState";
import { useSlashMenuKeyboard } from "../hooks/useSlashMenuKeyboard";
import { slashMenuFloatingKey } from "../slashMenuState";
import type { SlashCommandMenuProps } from "../types";
import { SlashCommandMenuPanel } from "./SlashCommandMenuPanel";
import type { SlashCommand } from "../../slashCommandTypes";

export const SlashCommandMenu = ({
  editor,
  enabled = true,
  extraCommands = [],
}: SlashCommandMenuProps) => {
  // The app's ThemeProvider is above this component; the argument composer
  // is mounted in a separate React root as a ProseMirror widget, so pass
  // the active theme along explicitly.
  const theme = useTheme();
  const {
    registry,
    displayedCommands,
    selectedIndex,
    setSelectedIndex,
  } = useSlashCommandMenuState(editor, extraCommands);
  const selectedItemRef = useSelectedItemScroll(selectedIndex);

  useSlashMenuKeyboard({
    editor,
    enabled,
    theme,
    registry,
    selectedIndex,
    setSelectedIndex,
  });

  const activate = (command: SlashCommand) => {
    activateSlashCommand(editor, command, theme);
  };

  return (
    <FloatingMenu
      editor={editor}
      pluginKey={slashMenuFloatingKey}
      options={{ placement: "bottom-start", offset: 8, flip: true }}
      shouldShow={() =>
        enabled && editor.isEditable && isSlashCommandContext(editor)
      }
    >
      <SlashCommandMenuPanel
        displayedCommands={displayedCommands}
        selectedIndex={selectedIndex}
        selectedItemRef={selectedItemRef}
        onActivate={activate}
        onHover={setSelectedIndex}
      />
    </FloatingMenu>
  );
};
