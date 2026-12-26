import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import BoltIcon from "@mui/icons-material/Bolt";
import { useCreateNote } from "../../api/queries/useNoteQueries";
import { useShelves } from "../../api/queries/shelfQueries";
import { UserError } from "../../api/models/UserError";
import type { ShelfReply } from "../../api/models/shelf";
import { useSelectedShelfStore } from "../../zustand/useSelectedShelfStore";
import { note_of_date_at_hour } from "../../utils/NoteTitleTemplates";

const shelfLabelOf = (shelf: ShelfReply): string =>
  shelf.display_name ?? shelf.slug ?? shelf.id;

/**
 * Compact "type it and go" note form for the Home widget grid.
 *
 * Uses the currently selected shelf when there is one; under "All
 * shelves" the user picks a shelf inline because the API always needs
 * either a shelf or a directory. Submitting creates the note and opens
 * it in the editor.
 */
export const QuickCaptureWidget: React.FC = () => {
  const navigate = useNavigate();
  const createNote = useCreateNote();
  const selectedShelfId = useSelectedShelfStore((s) => s.selectedShelfId);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetShelfId, setTargetShelfId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const needsExplicitShelf = selectedShelfId === null;
  const { data: shelves, isLoading: shelvesLoading } = useShelves(
    { include_books: false },
    { enabled: needsExplicitShelf },
  );

  const isSaving = createNote.isPending;
  const hasInput = title.trim() !== "" || content.trim() !== "";
  const canSubmit = !isSaving && hasInput;

  const submit = async () => {
    if (!canSubmit) {
      return;
    }
    if (needsExplicitShelf && targetShelfId === "") {
      setError("Pick a shelf before capturing this note.");
      return;
    }

    setError(null);
    try {
      // Mirror CreateNote: the backend rejects an empty content body.
      const note = await createNote.mutateAsync({
        title: title.trim() || note_of_date_at_hour(),
        content: content.trim() === "" ? " " : content,
        shelf_id: needsExplicitShelf
          ? targetShelfId
          : (selectedShelfId ?? undefined),
      });
      setTitle("");
      setContent("");
      navigate(`/n/${note.id}`);
    } catch (caught) {
      if (caught instanceof UserError) {
        setError(caught.description || caught.title);
      } else {
        setError("Failed to create note.");
      }
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit();
  };

  const handleShortcut = (event: KeyboardEvent<HTMLElement>) => {
    if (
      event.key === "Enter" &&
      (event.metaKey || event.ctrlKey) &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
      sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <BoltIcon color="primary" fontSize="small" />
        <Typography variant="h5" color="textPrimary">
          Quick capture
        </Typography>
      </Stack>

      {needsExplicitShelf && (
        <TextField
          select
          size="small"
          label="Shelf"
          value={targetShelfId}
          onChange={(event) => {
            setTargetShelfId(event.target.value);
            setError(null);
          }}
          disabled={isSaving || shelvesLoading}
          helperText={
            shelvesLoading
              ? "Loading shelves…"
              : "All shelves is selected, so pick where this note goes."
          }
        >
          <MenuItem value="" disabled>
            Pick a shelf
          </MenuItem>
          {(shelves ?? []).map((shelf) => (
            <MenuItem key={shelf.id} value={shelf.id}>
              {shelfLabelOf(shelf)}
            </MenuItem>
          ))}
        </TextField>
      )}

      <TextField
        size="small"
        placeholder="Title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={handleShortcut}
        disabled={isSaving}
        fullWidth
      />
      <TextField
        placeholder="Write something…"
        multiline
        minRows={4}
        maxRows={10}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        onKeyDown={handleShortcut}
        disabled={isSaving}
        fullWidth
      />

      {error !== null && (
        <Alert severity="error" sx={{ py: 0.25 }}>
          {error}
        </Alert>
      )}

      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", justifyContent: "space-between" }}
      >
        <Typography variant="caption" color="textSecondary">
          Ctrl / ⌘ + Enter
        </Typography>
        <Button
          type="submit"
          variant="contained"
          size="small"
          disabled={!canSubmit}
          startIcon={
            isSaving ? (
              <CircularProgress size={14} color="inherit" />
            ) : (
              <BoltIcon fontSize="small" />
            )
          }
        >
          {isSaving ? "Saving…" : "Capture"}
        </Button>
      </Stack>
    </Box>
  );
};

export default QuickCaptureWidget;
