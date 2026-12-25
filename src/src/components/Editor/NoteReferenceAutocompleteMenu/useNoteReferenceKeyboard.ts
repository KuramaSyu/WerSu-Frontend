import { useEffect } from "react";
import type { Editor } from "@tiptap/core";
import type { MinimalNote } from "../../../api/models/search";

interface Params {
  editor: Editor;
  enabled: boolean;
  isOpen: boolean;
  options: MinimalNote[];
  safeIndex: number;
  onChoose: (note: MinimalNote | undefined) => void;
  setSelectedIndex: React.Dispatch<React.SetStateAction<number>>;
}

/**
 * Arrow/Enter/Tab keyboard navigation for the note-reference dropdown,
 * bound in capture phase on the editor DOM.
 */
export const useNoteReferenceKeyboard = ({
  editor,
  enabled,
  isOpen,
  options,
  safeIndex,
  onChoose,
  setSelectedIndex,
}: Params): void => {
  useEffect(() => {
    if (!editor.view || editor.isDestroyed) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!enabled || !editor.isEditable || !isOpen) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedIndex((prev) =>
          options.length === 0
            ? 0
            : Math.min(prev + 1, options.length - 1),
        );
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        const option = options[safeIndex];
        if (!option) return;
        event.preventDefault();
        onChoose(option);
      }
    };

    editor.view.dom.addEventListener("keydown", handleKeyDown, true);
    return () => {
      if (editor.view && !editor.isDestroyed) {
        editor.view.dom.removeEventListener("keydown", handleKeyDown, true);
      }
    };
    // `onChoose` is intentionally derived from the current render; the
    // effect already re-binds whenever the highlighted option changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, enabled, isOpen, options, safeIndex]);
};
