import {
  CircularProgress,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import type { MinimalNote } from "../../../api/models/search";
import { KeyboardNavigationList } from "../../KeyboardNavigationList";

export interface NoteReferenceMenuPanelProps {
  rawQuery: string;
  isFetching: boolean;
  options: MinimalNote[];
  safeIndex: number;
  onChoose: (note: MinimalNote | undefined) => void;
  onSelectIndex: (index: number) => void;
}

export const NoteReferenceMenuPanel = ({
  rawQuery,
  isFetching,
  options,
  safeIndex,
  onChoose,
  onSelectIndex,
}: NoteReferenceMenuPanelProps) => (
  <Paper elevation={1} sx={{ minWidth: 280, maxWidth: 380, py: 1 }}>
    <Typography
      variant="subtitle2"
      sx={{ px: 2, pb: 1, textTransform: "uppercase" }}
    >
      Link note
    </Typography>

    {rawQuery.length === 0 ? (
      <Typography variant="body2" color="textSecondary" sx={{ px: 2 }}>
        Type a note title or id to search.
      </Typography>
    ) : isFetching && options.length === 0 ? (
      <Stack
        direction="row"
        spacing={1}
        sx={{ px: 2, py: 1, alignItems: "center" }}
      >
        <CircularProgress size={14} />
        <Typography variant="body2" color="textSecondary">
          Searching notes...
        </Typography>
      </Stack>
    ) : (
      <KeyboardNavigationList
        itemCount={options.length}
        selectedIndex={safeIndex}
        onSelectedIndexChange={(index, source) => {
          if (source === "mouse") onSelectIndex(index);
        }}
        keyboardEnabled={false}
        scrollBlock="nearest"
        sx={{ maxHeight: 300, overflowY: "auto" }}
      >
        {({ hoverEnabled, hoverIndex }) => (
          <List dense disablePadding>
            {options.map((note, index) => (
              <ListItemButton
                key={note.id}
                data-navigation-index={index}
                onMouseDown={(event) => {
                  event.preventDefault();
                  onChoose(note);
                }}
                onMouseEnter={() => hoverIndex(index)}
                sx={{
                  px: 0,
                  backgroundColor:
                    index === safeIndex ? "action.selected" : undefined,
                  "&:hover": {
                    backgroundColor: hoverEnabled
                      ? index === safeIndex
                        ? "action.selected"
                        : "action.hover"
                      : index === safeIndex
                        ? "action.selected"
                        : "transparent",
                  },
                }}
              >
                <ListItemText
                  sx={{ px: 2, m: 0 }}
                  primary={note.title || "(Untitled note)"}
                  slotProps={{
                    primary: { noWrap: true },
                  }}
                />
              </ListItemButton>
            ))}
            {options.length === 0 && !isFetching && (
              <ListItemButton disabled>
                <ListItemText primary="No notes found" />
              </ListItemButton>
            )}
          </List>
        )}
      </KeyboardNavigationList>
    )}
  </Paper>
);
