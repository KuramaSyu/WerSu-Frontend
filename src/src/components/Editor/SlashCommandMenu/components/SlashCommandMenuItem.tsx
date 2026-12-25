import { ListItemButton, ListItemText } from "@mui/material";
import type { SlashCommand } from "../../slashCommandTypes";

export interface SlashCommandMenuItemProps {
  command: SlashCommand;
  commandName: string;
  selected: boolean;
  hoverEnabled: boolean;
  navigationIndex: number;
  onActivate: () => void;
  onHover: () => void;
}

export const SlashCommandMenuItem = ({
  command,
  commandName,
  selected,
  hoverEnabled,
  navigationIndex,
  onActivate,
  onHover,
}: SlashCommandMenuItemProps) => (
  <ListItemButton
    data-navigation-index={navigationIndex}
    onMouseDown={(event) => {
      event.preventDefault();
      onActivate();
    }}
    onMouseEnter={onHover}
    sx={{
      px: 0,
      m: 0,
      backgroundColor: selected ? "action.selected" : undefined,
      // Arrow-key navigation locks out pointer hover selection; suppress
      // the CSS hover highlight too so only the keyboard-selected row
      // stays marked.
      "&:hover": {
        backgroundColor: hoverEnabled
          ? selected
            ? "action.selected"
            : "action.hover"
          : selected
            ? "action.selected"
            : "transparent",
      },
    }}
  >
    <ListItemText
      sx={{ pl: 2, m: 0 }}
      primary={command.label}
      secondary={commandName}
    />
  </ListItemButton>
);
