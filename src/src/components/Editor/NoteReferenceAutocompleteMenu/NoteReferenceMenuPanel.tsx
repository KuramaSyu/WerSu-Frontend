import type { MutableRefObject } from "react";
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

export interface NoteReferenceMenuPanelProps {
  rawQuery: string;
  isFetching: boolean;
  options: MinimalNote[];
  safeIndex: number;
  selectedItemRef: MutableRefObject<HTMLDivElement | null>;
  onChoose: (note: MinimalNote | undefined) => void;
  onHover: (index: number) => void;
}

export const NoteReferenceMenuPanel = ({
  rawQuery,
  isFetching,
  options,
  safeIndex,
  selectedItemRef,
  onChoose,
  onHover,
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
      <List dense disablePadding sx={{ maxHeight: 300, overflowY: "auto" }}>
        {options.map((note, index) => (
          <ListItemButton
            key={note.id}
            ref={index === safeIndex ? selectedItemRef : undefined}
            onMouseDown={(event) => {
              event.preventDefault();
              onChoose(note);
            }}
            onMouseEnter={() => onHover(index)}
            sx={{
              px: 0,
              backgroundColor:
                index === safeIndex ? "action.selected" : undefined,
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
  </Paper>
);
