import { useEffect, useMemo, useRef, useState } from "react";
import { useEditorState } from "@tiptap/react";
import { FloatingMenu } from "@tiptap/react/menus";
import { useQuery } from "@tanstack/react-query";
import type { Editor } from "@tiptap/core";
import type { MinimalNote } from "../../../api/models/search";
import { RestNotesSearchType } from "../../../api/models/search";
import { getSearchNotesApi } from "../../../api/SearchNotesApi";
import {
  getNoteReferenceAutocompleteContext,
  insertNoteReferenceFromAutocomplete,
  isNoteReferenceAutocompleteOpen,
  noteReferenceAutocompleteFloatingKey,
} from "../NoteReferenceAutocomplete";
import { NoteReferenceMenuPanel } from "./NoteReferenceMenuPanel";
import { useDebouncedValue } from "./useDebouncedValue";
import { useNoteReferenceKeyboard } from "./useNoteReferenceKeyboard";

export interface NoteReferenceAutocompleteMenuProps {
  editor: Editor;
  enabled?: boolean;
}

const SEARCH_LIMIT = 8;
const searchNotesApi = getSearchNotesApi();

/**
 * Note search dropdown for `{{query}}` autocomplete. Selection replaces
 * the whole brace block with a `noteReference` atom; the menu itself
 * never changes the surrounding prose.
 */
export const NoteReferenceAutocompleteMenu = ({
  editor,
  enabled = true,
}: NoteReferenceAutocompleteMenuProps) => {
  const { context, isOpen } = useEditorState({
    editor,
    selector: (ctx) => ({
      context: getNoteReferenceAutocompleteContext(ctx.editor),
      isOpen: isNoteReferenceAutocompleteOpen(ctx.editor),
    }),
  });

  const rawQuery = context?.searchQuery.trim() ?? "";
  const debouncedQuery = useDebouncedValue(rawQuery, 180);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const { data: notes = [], isFetching } = useQuery({
    queryKey: [
      "notes",
      "reference-autocomplete",
      RestNotesSearchType.TYPO_TOLERANT,
      debouncedQuery,
      SEARCH_LIMIT,
    ],
    queryFn: async (): Promise<MinimalNote[]> => {
      const reply = await searchNotesApi.search(
        RestNotesSearchType.TYPO_TOLERANT,
        debouncedQuery,
        { limit: SEARCH_LIMIT, offset: 0 },
      );
      return reply.notes;
    },
    enabled: enabled && isOpen && debouncedQuery.length > 0,
  });

  const options = useMemo(() => notes.slice(0, SEARCH_LIMIT), [notes]);
  // Clamp during render instead of resetting via an effect, so the
  // highlighted row always points at a real option.
  const safeIndex =
    options.length === 0 ? 0 : Math.min(selectedIndex, options.length - 1);

  const selectedItemRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    selectedItemRef.current?.scrollIntoView({ block: "nearest" });
  }, [safeIndex]);

  const choose = (note: MinimalNote | undefined) => {
    if (!note || !context) return;
    insertNoteReferenceFromAutocomplete(editor, context, note.id);
    setSelectedIndex(0);
  };

  useNoteReferenceKeyboard({
    editor,
    enabled,
    isOpen,
    options,
    safeIndex,
    onChoose: choose,
    setSelectedIndex,
  });

  return (
    <FloatingMenu
      editor={editor}
      pluginKey={noteReferenceAutocompleteFloatingKey}
      options={{ placement: "bottom-start", offset: 6, flip: true }}
      shouldShow={() =>
        enabled && editor.isEditable && isNoteReferenceAutocompleteOpen(editor)
      }
    >
      <NoteReferenceMenuPanel
        rawQuery={rawQuery}
        isFetching={isFetching}
        options={options}
        safeIndex={safeIndex}
        selectedItemRef={selectedItemRef}
        onChoose={choose}
        onHover={setSelectedIndex}
      />
    </FloatingMenu>
  );
};

export default NoteReferenceAutocompleteMenu;
