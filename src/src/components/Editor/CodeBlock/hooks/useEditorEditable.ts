import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";

/**
 * Tracks editor editability. `useEditorState` only listens to ProseMirror
 * transactions, but `editor.setEditable(...)` emits an `update` event
 * without a transaction. Subscribe to both so toggling view/edit mode
 * flips the gutter immediately.
 */
export const useEditorEditable = (editor: Editor): boolean => {
  const [isEditable, setIsEditable] = useState(editor.isEditable);

  useEffect(() => {
    const sync = () => setIsEditable(editor.isEditable);
    sync();
    editor.on("update", sync);
    editor.on("transaction", sync);
    return () => {
      editor.off("update", sync);
      editor.off("transaction", sync);
    };
  }, [editor]);

  return isEditable;
};
