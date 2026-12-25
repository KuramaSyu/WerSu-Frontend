import { Stack, ToggleButtonGroup } from "@mui/material";
import { useEditorState } from "@tiptap/react";
import { analyseSelection, analyseTableAtPos } from "../../BubbleMenus/bubbleMenuStrategies";
import { tableCommandsFor } from "../../tableCommands";
import { iconForName } from "../../editorIcons";
import { commandPaletteKey } from "./toolHelpers";
import { TippedToggle } from "./TippedToggle";
import type { FormattingContextProps } from "./types";

export const TableTools: React.FC<FormattingContextProps> = ({
  editor,
  disabled,
}) => {
  const analysis = useEditorState({
    editor,
    selector: (ctx) => {
      const state = ctx.editor.state;
      const base = analyseSelection(state);
      // A collapsed caret inside a cell is reported as "empty" by
      // analyseSelection. The rail should still offer table actions
      // whenever the caret sits in a table, so resolve the cell at the
      // caret position in that case.
      if (base.kind === "empty") {
        return analyseTableAtPos(state, state.selection.from);
      }
      return base;
    },
  });
  const commands = tableCommandsFor(analysis);

  // The rail is narrow; wrap the (potentially ~10) table actions into
  // rows instead of one unbreakable ToggleButtonGroup.
  const rows: Array<typeof commands> = [];
  for (let index = 0; index < commands.length; index += 4) {
    rows.push(commands.slice(index, index + 4));
  }

  return (
    <Stack spacing={1}>
      {rows.map((row) => (
        <ToggleButtonGroup
          key={row.map((command) => command.id).join(":")}
          size="small"
          color="primary"
        >
          {row.map((command) => {
            const label = command.label(analysis);
            const paletteKey = commandPaletteKey(command.id);
            return (
              <TippedToggle
                key={command.id}
                title={label}
                ariaLabel={label}
                value={command.id}
                disabled={disabled}
                onClick={() => command.run(editor, analysis)}
                sx={paletteKey ? { color: `${paletteKey}.main` } : undefined}
              >
                {iconForName(command.bubbleIcon)}
              </TippedToggle>
            );
          })}
        </ToggleButtonGroup>
      ))}
    </Stack>
  );
};
