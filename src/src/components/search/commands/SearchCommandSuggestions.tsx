import React from "react";
import {
  Box,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { SearchCommandSuggestion } from "./searchCommands";
import { KeyboardNavigationList } from "../../KeyboardNavigationList";

interface Props {
  suggestions: SearchCommandSuggestion[];
  selectedIndex: number;
  onPick: (suggestion: SearchCommandSuggestion) => void;
  onSelectIndex: (index: number) => void;
}

// Dropdown rendered under the search input while the user types a
// slash command. Keyboard handling lives in SearchOverlayHeader so the
// input keeps focus; the scroll list still handles scroll-into-view and
// the mouse hover lock through KeyboardNavigationList.
export const SearchCommandSuggestions: React.FC<Props> = ({
  suggestions,
  selectedIndex,
  onPick,
  onSelectIndex,
}) => {
  if (suggestions.length === 0) return null;

  return (
    <Paper
      elevation={1}
      sx={{
        position: "absolute",
        top: "calc(100% + 4px)",
        left: 0,
        right: 0,
        zIndex: 1400,
        maxHeight: 280,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        borderRadius: 2,
        // Paper tone darkened a touch so the menu reads as a distinct
        // surface without the heavy elevation shadow.
        backgroundColor: (theme) => theme.palette.background.paper,
        backgroundImage: (theme) =>
          `linear-gradient(${alpha(theme.palette.common.black, 0.14)}, ${alpha(
            theme.palette.common.black,
            0.14,
          )})`,
        border: (theme) =>
          `1px solid ${alpha(theme.palette.divider, 0.2)}`,
      }}
    >
      <Typography
        variant="caption"
        sx={{
          display: "block",
          px: 2,
          pt: 1,
          pb: 0.5,
          color: "text.secondary",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          flexShrink: 0,
        }}
      >
        Commands · Tab to complete · Enter to run
      </Typography>
      <KeyboardNavigationList
        itemCount={suggestions.length}
        selectedIndex={selectedIndex}
        onSelectedIndexChange={(_index, source) => {
          if (source === "mouse") onSelectIndex(_index);
        }}
        keyboardEnabled={false}
        scrollBlock="nearest"
        sx={{ maxHeight: 248, overflowY: "auto", minHeight: 0 }}
      >
        {({ hoverEnabled, hoverIndex }) => (
          <List dense disablePadding>
            {suggestions.map((suggestion, index) => (
              <ListItemButton
                key={suggestion.id}
                data-navigation-index={index}
                selected={index === selectedIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(suggestion)}
                onMouseEnter={() => hoverIndex(index)}
                sx={{
                  alignItems: "flex-start",
                  py: 0.75,
                  "&:hover": {
                    backgroundColor: hoverEnabled
                      ? index === selectedIndex
                        ? "action.selected"
                        : "action.hover"
                      : index === selectedIndex
                        ? "action.selected"
                        : "transparent",
                  },
                }}
              >
                <ListItemText
                  primary={suggestion.label}
                  secondary={suggestion.hint}
                  slotProps={{
                    primary: {
                      sx: {
                        fontFamily: "monospace",
                        fontWeight: 600,
                      },
                    },
                    secondary: {
                      sx: { whiteSpace: "normal" },
                    },
                  }}
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </KeyboardNavigationList>
      <Box sx={{ height: 4, flexShrink: 0 }} />
    </Paper>
  );
};

export default SearchCommandSuggestions;
