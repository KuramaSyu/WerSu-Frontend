import type { MutableRefObject } from "react";
import {
  CircularProgress,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Popper,
  Typography,
} from "@mui/material";
import type {
  SlashCommandArgument,
  SlashCommandArgumentOption,
} from "../slashCommandTypes";

export interface SuggestionMenuProps {
  anchorEl: HTMLInputElement | null;
  open: boolean;
  focusedArg: SlashCommandArgument | null;
  suggestions: SlashCommandArgumentOption[];
  loading: boolean;
  selectedIndex: number;
  selectedItemRef: MutableRefObject<HTMLDivElement | null>;
  onChoose: (option: SlashCommandArgumentOption | undefined) => void;
  onHover: (index: number) => void;
}

/**
 * Autocomplete dropdown rendered above the focused argument chip. The
 * argument header stays outside the scrolling list so options can never
 * render on top of it.
 */
export const SuggestionMenu = ({
  anchorEl,
  open,
  focusedArg,
  suggestions,
  loading,
  selectedIndex,
  selectedItemRef,
  onChoose,
  onHover,
}: SuggestionMenuProps) => (
  <Popper
    open={open && Boolean(anchorEl)}
    anchorEl={anchorEl}
    placement="top-start"
    modifiers={[{ name: "offset", options: { offset: [0, 6] } }]}
    sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}
  >
    <Paper
      elevation={3}
      data-slash-command-autocomplete
      sx={{ minWidth: 240, maxWidth: 340, overflow: "hidden" }}
    >
      {/* Keep the argument header outside the scrolling list so
          options can never render on top of it. It is its own Paper at
          a higher elevation than the suggestion list below. */}
      <Paper
        elevation={4}
        square
        sx={{
          position: "relative",
          zIndex: 1,
          px: 2,
          pt: 1,
          pb: 0.75,
          borderBottom: 1,
          borderColor: "divider",
          lineHeight: 1.4,
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          {focusedArg?.name}
          {focusedArg?.required ? " *" : ""}
        </Typography>
        {focusedArg?.description ? (
          <Typography variant="caption" color="text.secondary" component="div">
            {focusedArg.description}
          </Typography>
        ) : null}
      </Paper>
      <List dense disablePadding sx={{ maxHeight: 240, overflowY: "auto" }}>
        {loading && suggestions.length === 0 ? (
          <ListItemButton disabled sx={{ px: 2 }}>
            <CircularProgress size={14} sx={{ mr: 1 }} />
            <ListItemText
              primary="Loading…"
              slotProps={{ primary: { variant: "body2" } }}
            />
          </ListItemButton>
        ) : (
          suggestions.map((option, index) => (
            <ListItemButton
              key={`${option.value}-${index}`}
              ref={index === selectedIndex ? selectedItemRef : undefined}
              onMouseDown={(event) => {
                event.preventDefault();
                onChoose(option);
              }}
              onMouseEnter={() => onHover(index)}
              selected={index === selectedIndex}
              sx={{ px: 2 }}
            >
              <ListItemText
                primary={option.label ?? option.value}
                secondary={option.description}
                slotProps={{
                  primary: { noWrap: true },
                  secondary: { noWrap: true },
                }}
              />
            </ListItemButton>
          ))
        )}
        {!loading && suggestions.length === 0 ? (
          <ListItemButton disabled sx={{ px: 2 }}>
            <ListItemText primary="No matches" />
          </ListItemButton>
        ) : null}
      </List>
    </Paper>
  </Popper>
);
