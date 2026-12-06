// ---------------------------------------------------------------------------
// SavedVersionChoiceController
// Watches the transition into edit mode. If a newer saved version landed on
// the server than the live / offline / draft variant was last edited, it
// offers a one-time choice before the user starts editing the stale base.
//
// The prompt is deliberately scoped to a note's mounted editor session and
// to the newest version id: choosing "keep current" suppresses the prompt
// until a newer saved version appears, and switching read -> write again
// does not nag the same decision twice.
// ---------------------------------------------------------------------------

import { memo, useCallback, useEffect, useState } from "react";
import type { Note } from "../../api/models/search";
import type { NoteVersionSummaryReply } from "../../api/models/activity";
import { SavedVersionChoiceModal } from "../../components/SavedVersionChoiceModal";
import { useNoteActivity } from "../../api/queries/recentActivity";
import { useActiveNoteStore } from "../../zustand/editorStore";
import { useDraftStore } from "../../zustand/useDraftStore";
import useInfoStore, { SnackbarUpdateImpl } from "../../zustand/InfoStore";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { usePublicRouteReady } from "../../hooks/usePublicRouteReady";
import { getCollabEntry } from "../../hooks/useNoteCollaboration";
import { getPublicCollabEntry } from "../../hooks/usePublicNoteCollaboration";
import { clearLocalEdits } from "../../hooks/collabCache";
import {
  getSavedVersionPrompt,
  type SavedVersionPromptData,
} from "../../utils/savedVersionChoice";

// Give the collab provider / IndexedDB persistence a beat to hydrate the
// live Y.Doc before we compare it with the saved note. Without this, a
// freshly mounted editor can briefly look empty and produce a false diff.
const HYDRATION_SETTLE_MS = 600;

interface PromptState {
  data: SavedVersionPromptData;
  savedTitle: string;
  localTitle: string;
  versionKey: string;
}

export interface SavedVersionChoiceControllerProps {
  noteId: string | undefined;
  note: Note | undefined;
}

const SavedVersionChoiceControllerImpl: React.FC<
  SavedVersionChoiceControllerProps
> = ({ noteId, note }) => {
  const editMode = useEditorSettings((s) => s.editMode);
  const editor = useActiveNoteStore((s) => s.editor);
  const { isPublic } = usePublicRouteReady({ timeoutMs: 0 });
  const { data: versions } = useNoteActivity(noteId ?? "");
  const latestVersion: NoteVersionSummaryReply | undefined = versions?.[0];
  const draftUpdatedAt = useDraftStore((s) =>
    noteId ? s.drafts[noteId]?.updatedAt : undefined,
  );

  const [prompt, setPrompt] = useState<PromptState | null>(null);
  const [resolvedKey, setResolvedKey] = useState<string | null>(null);

  const savedVersionKey = note
    ? `${latestVersion?.version_id ?? ""}|${note.updated_at ?? ""}`
    : null;

  useEffect(() => {
    if (!editMode) return;
    if (
      !noteId ||
      !note ||
      !editor ||
      !savedVersionKey ||
      prompt ||
      resolvedKey === savedVersionKey
    ) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      const store = useActiveNoteStore.getState();
      if (store.noteId !== noteId) return;

      const entry = isPublic
        ? getPublicCollabEntry(noteId)
        : getCollabEntry(noteId);
      const localLastEditAt =
        Math.max(draftUpdatedAt ?? 0, entry?.lastLocalEditAt ?? 0) || null;
      const savedMarkdown = note.content || note.stripped_content || "";
      const localMarkdown = store.getContent();

      const data = getSavedVersionPrompt({
        savedVersionCreatedAt: latestVersion?.created_at ?? null,
        savedUpdatedAt: note.updated_at,
        localLastEditAt,
        savedMarkdown,
        localMarkdown,
      });
      if (!data) return;

      setPrompt({
        data,
        savedTitle: note.title,
        localTitle: store.title,
        versionKey: savedVersionKey,
      });
    }, HYDRATION_SETTLE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    editMode,
    noteId,
    note,
    editor,
    savedVersionKey,
    prompt,
    resolvedKey,
    latestVersion?.created_at,
    draftUpdatedAt,
    isPublic,
  ]);

  const handleUseSaved = useCallback(() => {
    if (!prompt || !noteId) return;
    const store = useActiveNoteStore.getState();
    store.setTitle(prompt.savedTitle);
    store.replaceContent(prompt.data.savedMarkdown);
    useDraftStore.getState().clearDraft(noteId);

    // The replacement is now the saved baseline, so any queued offline
    // edits must not reconnect as a conflict against the user's choice.
    const entry = isPublic
      ? getPublicCollabEntry(noteId)
      : getCollabEntry(noteId);
    if (entry) clearLocalEdits(entry);

    useInfoStore
      .getState()
      .setMessage(
        new SnackbarUpdateImpl("Loaded the last saved version", "success"),
      );

    setResolvedKey(prompt.versionKey);
    setPrompt(null);
  }, [prompt, noteId, isPublic]);

  const handleUseLocal = useCallback(() => {
    if (prompt) setResolvedKey(prompt.versionKey);
    setPrompt(null);
  }, [prompt]);

  return (
    <SavedVersionChoiceModal
      open={editMode && prompt !== null}
      prompt={editMode ? (prompt?.data ?? null) : null}
      savedTitle={prompt?.savedTitle ?? ""}
      localTitle={prompt?.localTitle ?? ""}
      onUseSaved={handleUseSaved}
      onUseLocal={handleUseLocal}
    />
  );
};

export const SavedVersionChoiceController = memo(
  SavedVersionChoiceControllerImpl,
);
