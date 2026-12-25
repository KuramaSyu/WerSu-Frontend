import {
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Typography,
} from "@mui/material";
import type { SlashCommand } from "../../slashCommandTypes";
import type { DisplayedSlashCommand } from "../types";
import { KeyboardNavigationList } from "../../../KeyboardNavigationList";
import { MENU_ELEVATION } from "../../../../statics";
import { SlashCommandMenuItem } from "./SlashCommandMenuItem";

export interface SlashCommandMenuPanelProps {
  displayedCommands: DisplayedSlashCommand[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onActivate: (command: SlashCommand) => void;
}

export const SlashCommandMenuPanel = ({
  displayedCommands,
  selectedIndex,
  onSelectIndex,
  onActivate,
}: SlashCommandMenuPanelProps) => (
  <Paper
    elevation={MENU_ELEVATION}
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
    <KeyboardNavigationList
      itemCount={displayedCommands.length}
      selectedIndex={selectedIndex}
      onSelectedIndexChange={(index, source) => {
        if (source === "mouse") onSelectIndex(index);
      }}
      keyboardEnabled={false}
      scrollBlock="nearest"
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
      {({ hoverEnabled, hoverIndex }) => (
        <List dense disablePadding component={"nav"}>
          {displayedCommands.map(({ command, commandName }, index) => (
            <SlashCommandMenuItem
              key={command.id}
              command={command}
              commandName={commandName}
              selected={index === selectedIndex}
              hoverEnabled={hoverEnabled}
              navigationIndex={index}
              onActivate={() => onActivate(command)}
              onHover={() => hoverIndex(index)}
            />
          ))}
          {displayedCommands.length === 0 && (
            <ListItemButton disabled>
              <ListItemText primary="No matching commands" />
            </ListItemButton>
          )}
        </List>
      )}
    </KeyboardNavigationList>
  </Paper>
);
