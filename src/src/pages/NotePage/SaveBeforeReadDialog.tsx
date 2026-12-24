import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";

export interface SaveBeforeReadDialogProps {
  open: boolean;
  /** Disables the actions and shows a spinner while the save is in flight. */
  saving: boolean;
  /** Persist the note, then switch to read mode. */
  onSave: () => void;
  /** Switch to read mode without persisting; the edits stay in the editor. */
  onSkipSave: () => void;
  /** Close the dialog and stay in edit mode. */
  onCancel: () => void;
  /** Optional copy overrides so the dialog can be reused for other prompts. */
  title?: string;
  message?: string;
  saveLabel?: string;
  skipLabel?: string;
  cancelLabel?: string;
}

/**
 * Reusable prompt shown when the user leaves write mode and the note
 * needs an explicit save decision (for example when its content is
 * empty). Callers own the save/exit behavior through the callbacks.
 */
export const SaveBeforeReadDialog: React.FC<SaveBeforeReadDialogProps> = ({
  open,
  saving,
  onSave,
  onSkipSave,
  onCancel,
  title = "Save your changes?",
  message = "You are about to leave edit mode. Do you want to save your changes first?",
  saveLabel = "Save",
  skipLabel = "Don't save",
  cancelLabel = "Cancel",
}) => (
  <Dialog
    open={open}
    onClose={saving ? undefined : onCancel}
    maxWidth="xs"
    fullWidth
    data-testid="save-before-read-dialog"
  >
    <DialogTitle>{title}</DialogTitle>
    <DialogContent>
      <DialogContentText>{message}</DialogContentText>
    </DialogContent>
    <DialogActions>
      <Button onClick={onCancel} disabled={saving}>
        {cancelLabel}
      </Button>
      <Button onClick={onSkipSave} disabled={saving}>
        {skipLabel}
      </Button>
      <Button
        variant="contained"
        onClick={onSave}
        disabled={saving}
        startIcon={
          saving ? <CircularProgress size={16} color="inherit" /> : undefined
        }
      >
        {saveLabel}
      </Button>
    </DialogActions>
  </Dialog>
);
