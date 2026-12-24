// ---------------------------------------------------------------------------
// useLeaveWriteMode
// Shared leave-write-mode behavior for the note editor. Leaving write
// mode autosaves non-empty notes. When the note body is empty we do
// not silently persist an empty document; instead the reusable
// SaveBeforeReadDialog asks whether to save, skip, or stay editing.
// ---------------------------------------------------------------------------

import { useCallback, useState } from "react";
import { useActiveNoteStore } from "../../zustand/editorStore";
import { useDraftStore } from "../../zustand/useDraftStore";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { SaveBeforeReadDialog } from "./SaveBeforeReadDialog";

export interface LeaveWriteModeController {
  /** Leave write mode, autosaving or prompting as appropriate. */
  requestLeave: () => void | Promise<void>;
  /** Dialog element to mount once alongside the editor. */
  dialog: React.ReactNode;
}

/**
 * Returns the leave-write-mode handler plus the single dialog instance
 * that renders its prompt. Mount the returned `dialog` once in the
 * editor tree and pass `requestLeave` to every leave affordance.
 */
export function useLeaveWriteMode(): LeaveWriteModeController {
  const editMode = useEditorSettings((s) => s.editMode);
  const setWrite = useEditorSettings((s) => s.setWrite);
  const save = useActiveNoteStore((s) => s.save);
  const isSaving = useActiveNoteStore((s) => s.isSaving);
  const [promptOpen, setPromptOpen] = useState(false);

  // Persist the active note and report whether the save actually
  // settled. A failed save keeps the draft, which lets callers stay in
  // write mode so the user can retry rather than losing the chance to
  // persist.
  const persistNote = useCallback(async (): Promise<boolean> => {
    const noteId = useActiveNoteStore.getState().noteId;
    const hadDraft = noteId
      ? Boolean(useDraftStore.getState().drafts[noteId])
      : false;
    await save();
    return !(hadDraft && noteId && useDraftStore.getState().drafts[noteId]);
  }, [save]);

  const requestLeave = useCallback(async () => {
    if (!useEditorSettings.getState().editMode) {
      return;
    }
    const content = useActiveNoteStore.getState().getContent();
    if (content.trim() === "") {
      setPromptOpen(true);
      return;
    }
    if (await persistNote()) {
      setWrite(false);
    }
  }, [persistNote, setWrite]);

  const handleSaveAndLeave = useCallback(async () => {
    if (!(await persistNote())) {
      return;
    }
    setPromptOpen(false);
    setWrite(false);
  }, [persistNote, setWrite]);

  const handleSkipSave = useCallback(() => {
    setPromptOpen(false);
    setWrite(false);
  }, [setWrite]);

  const handleCancel = useCallback(() => {
    setPromptOpen(false);
  }, []);

  return {
    requestLeave,
    dialog: (
      <SaveBeforeReadDialog
        open={promptOpen && editMode}
        saving={isSaving}
        onSave={() => void handleSaveAndLeave()}
        onSkipSave={handleSkipSave}
        onCancel={handleCancel}
      />
    ),
  };
}
