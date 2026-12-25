import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import type { SlashCommand } from "../../slashCommandTypes";
import {
  SlashCommandRegistry,
  getSlashCommandName,
} from "../slashCommandRegistry";

/**
 * Keeps the command registry in sync with the injected `extraCommands`
 * and exposes the matching/displayed commands plus the highlighted index.
 */
export const useSlashCommandMenuState = (
  editor: Editor,
  extraCommands: SlashCommand[],
) => {
  const [registry] = useState(
    () => new SlashCommandRegistry(undefined, extraCommands),
  );

  useEffect(() => {
    registry.setExtraCommands(extraCommands);
  }, [extraCommands, registry]);

  const { matchingCommands, displayedCommands } = useEditorState({
    editor,
    selector: (ctx) => {
      const matchingCommands = registry.getMatchingCommands(ctx.editor);
      return {
        matchingCommands,
        displayedCommands: matchingCommands.map((command) => ({
          command,
          commandName: getSlashCommandName(ctx.editor, command),
        })),
      };
    },
  });

  // Index of the currently highlighted command for keyboard navigation.
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Clear the highlighted index when the matching command set changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedIndex(0);
  }, [matchingCommands]);

  return {
    registry,
    matchingCommands,
    displayedCommands,
    selectedIndex,
    setSelectedIndex,
  };
};
