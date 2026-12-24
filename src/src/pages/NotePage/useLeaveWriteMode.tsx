// ---------------------------------------------------------------------------
// useLeaveWriteMode
// Shared leave-write-mode behavior for the note editor. Leaving write
// mode switches to read mode immediately so the UI never waits on the
// network. Non-empty notes are then autosaved in the background and
// the fresh version is fetched from the backend to update the display.
// When the note body is empty we do not silently persist an empty
// document; instead the reusable SaveBeforeReadDialog asks whether to
// save, skip, or stay editing.
// ---------------------------------------------------------------------------

import { useCallback, useState } from "react";
import { queryClient } from "../../api/queryClient";
import { noteQueries } from "../../api/queries/useNoteQueries";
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

  // Fetch the just-saved note from the backend and apply it to the
  // read-mode display. The save response already updates the query
  // cache, but explicitly refetching guarantees the displayed note
  // matches the persisted backend version.
  const refreshFromBackend = useCallback(async () => {
    const noteId = useActiveNoteStore.getState().noteId;
    if (!noteId) {
      return;
    }
    try {
      const fresh = await queryClient.fetchQuery(
        noteQueries.detail(noteId, true),
      );
      const store = useActiveNoteStore.getState();
      if (store.noteId !== noteId || !fresh) {
        return;
      }
      store.setTitle(fresh.title);
      store.setContent(fresh.content || fresh.stripped_content || "", true);
    } catch {
      // The save path already surfaces failures via the snackbar; a
      // failed refresh should not block the mode switch.
    }
  }, []);

  // Snapshot the document before switching modes so the save request
  // carries the content the user was editing, even though the editor
  // re-binds to the read-mode document immediately.
  const switchToReadAndSave = useCallback(
    async (contentSnapshot: string) => {
      const store = useActiveNoteStore.getState();
      const noteId = store.noteId;
      const hadDraft = noteId
        ? Boolean(useDraftStore.getState().drafts[noteId])
        : false;

      setPromptOpen(false);
      setWrite(false);

      await save(undefined, contentSnapshot);

      // A failed save keeps the tracked draft. Only refresh the display
      // from the backend when the save actually settled.
      const saveFailed =
        hadDraft && noteId && useDraftStore.getState().drafts[noteId];
      if (!saveFailed) {
        await refreshFromBackend();
      }
    },
    [refreshFromBackend, save, setWrite],
  );

  const requestLeave = useCallback(async () => {
    if (!useEditorSettings.getState().editMode) {
      return;
    }
    const content = useActiveNoteStore.getState().getContent();
    if (content.trim() === "") {
      setPromptOpen(true);
      return;
    }
    await switchToReadAndSave(content);
  }, [switchToReadAndSave]);

  const handleSaveAndLeave = useCallback(async () => {
    const content = useActiveNoteStore.getState().getContent();
    await switchToReadAndSave(content);
  }, [switchToReadAndSave]);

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
