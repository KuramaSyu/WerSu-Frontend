// ---------------------------------------------------------------------------
// NoteEditor / PublicNoteEditor
// Thin wrappers that pick a collaboration hook and forward its
// { ydoc, provider } to the collab-agnostic NoteEditorCore. Memoized
// so a fresh note ref from Tanstack's useQuery does not tear down the
// editor's Tiptap instance or re-trigger provider listeners.
// ---------------------------------------------------------------------------

import { memo } from "react";
import { useNoteCollaboration } from "../../hooks/useNoteCollaboration";
import { usePublicNoteCollaboration } from "../../hooks/usePublicNoteCollaboration";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { useViewConfig } from "../../zustand/useViewConfig";
import { NoteEditorCore, type NoteEditorProps } from "./NoteEditorCore";
import { fragmentLength, logCollabContent } from "../../hooks/collabContentLog";

const NoteEditorImpl: React.FC<NoteEditorProps> = (props) => {
  const { noteId } = props;
  const editMode = useEditorSettings((s) => s.editMode);
  const readOnly = useViewConfig((s) => s.config.readOnly);
  const canCollaborate = editMode && !readOnly;
  const collaboration = useNoteCollaboration(
    canCollaborate ? noteId : undefined,
  );
  logCollabContent("editor-wrapper", noteId, {
    mode: canCollaborate ? "write" : "read",
    collabNoteId: canCollaborate ? noteId : undefined,
    hasEntry: !!collaboration,
    fragmentLen: collaboration ? fragmentLength(collaboration.ydoc) : -1,
  });
  return (
    <NoteEditorCore
      {...props}
      ydoc={collaboration?.ydoc ?? null}
      provider={collaboration?.provider ?? null}
    />
  );
};

/** Private-note editor: opens a JWT-authenticated Hocuspocus session via useNoteCollaboration. */
export const NoteEditor = memo(NoteEditorImpl);

const PublicNoteEditorImpl: React.FC<NoteEditorProps> = (props) => {
  const { noteId } = props;
  const editMode = useEditorSettings((s) => s.editMode);
  const readOnly = useViewConfig((s) => s.config.readOnly);
  const canCollaborate = editMode && !readOnly;
  const collaboration = usePublicNoteCollaboration(
    canCollaborate ? noteId : undefined,
  );
  return (
    <NoteEditorCore
      {...props}
      ydoc={collaboration?.ydoc ?? null}
      provider={collaboration?.provider ?? null}
    />
  );
};

/** Public/shared-note editor: opens a session via usePublicNoteCollaboration (share-token auth). */
export const PublicNoteEditor = memo(PublicNoteEditorImpl);
