import type { Ref } from "react";
import { ListItemButton, ListItemText } from "@mui/material";
import type { SlashCommand } from "../../slashCommandTypes";

export interface SlashCommandMenuItemProps {
  command: SlashCommand;
  commandName: string;
  selected: boolean;
  itemRef?: Ref<HTMLDivElement>;
  onActivate: () => void;
  onHover: () => void;
}

export const SlashCommandMenuItem = ({
  command,
  commandName,
  selected,
  itemRef,
  onActivate,
  onHover,
}: SlashCommandMenuItemProps) => (
  <ListItemButton
    ref={itemRef}
    onMouseDown={(event) => {
      event.preventDefault();
      onActivate();
    }}
    onMouseEnter={onHover}
    sx={{
      px: 0,
      m: 0,
      backgroundColor: selected ? "action.selected" : undefined,
    }}
  >
    <ListItemText
      sx={{ pl: 2, m: 0 }}
      primary={command.label}
      secondary={commandName}
    />
  </ListItemButton>
);
