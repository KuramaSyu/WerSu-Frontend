import type { RefObject } from "react";
import {
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Typography,
} from "@mui/material";
import type { SlashCommand } from "../../slashCommandTypes";
import type { DisplayedSlashCommand } from "../types";
import { SlashCommandMenuItem } from "./SlashCommandMenuItem";

export interface SlashCommandMenuPanelProps {
  displayedCommands: DisplayedSlashCommand[];
  selectedIndex: number;
  selectedItemRef: RefObject<HTMLDivElement | null>;
  onActivate: (command: SlashCommand) => void;
  onHover: (index: number) => void;
}

export const SlashCommandMenuPanel = ({
  displayedCommands,
  selectedIndex,
  selectedItemRef,
  onActivate,
  onHover,
}: SlashCommandMenuPanelProps) => (
  <Paper
    elevation={1}
    data-slash-command-menu
    sx={{
      minWidth: 220,
      maxWidth: 320,
      py: 1,
    }}
  >
    <Typography
      variant="subtitle2"
      sx={{
        textTransform: "uppercase",
        px: 2,
        pb: 1,
        color: "textPrimary",
      }}
    >
      Slash Commands
    </Typography>
    <List
      dense
      disablePadding
      component={"nav"}
      sx={{
        maxHeight: 300,
        overflowY: "scroll",

        // Scrollbar
        scrollbarWidth: "none",
        // currently not used since scrollbar is none, but also a good option with "thin" as scrollbarWidth
        // scrollbarColor: (theme) =>
        //   `${theme.palette.action.disabled} ${theme.palette.background.paper}`,
      }}
    >
      {displayedCommands.map(({ command, commandName }, index) => (
        <SlashCommandMenuItem
          key={command.id}
          command={command}
          commandName={commandName}
          selected={index === selectedIndex}
          itemRef={index === selectedIndex ? selectedItemRef : undefined}
          onActivate={() => onActivate(command)}
          onHover={() => onHover(index)}
        />
      ))}
      {displayedCommands.length === 0 && (
        <ListItemButton disabled>
          <ListItemText primary="No matching commands" />
        </ListItemButton>
      )}
    </List>
  </Paper>
);
