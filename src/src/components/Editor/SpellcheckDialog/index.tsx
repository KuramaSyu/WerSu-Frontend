// Per-note spell check settings.
//
// Off by default. Enabling it asks for a language, which is stored in
// the note's own preference row; nothing loads until it is enabled.

import { Dialog, DialogTitle } from "@mui/material";
import { useSpellcheckPreference } from "../../../hooks/useSpellcheckPreference";
import { SpellcheckForm } from "./SpellcheckForm";

export interface SpellcheckDialogProps {
  open: boolean;
  noteId?: string;
  onClose: () => void;
}

export const SpellcheckDialog: React.FC<SpellcheckDialogProps> = ({
  open,
  noteId,
  onClose,
}) => {
  const { preference, loaded, save, saving, error } =
    useSpellcheckPreference(noteId);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Spellcheck</DialogTitle>
      {open && loaded && (
        <SpellcheckForm
          key={noteId ?? ""}
          preference={preference}
          save={save}
          saving={saving}
          error={error}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
};

export default SpellcheckDialog;
