import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";

/** Mirrors `editor.isEditable` into React state and keeps it in sync. */
export const useEditorEditableState = (editor: Editor) => {
  const [isEditable, setIsEditable] = useState(editor.isEditable);

  useEffect(() => {
    const syncEditable = () => setIsEditable(editor.isEditable);
    editor.on("transaction", syncEditable);
    return () => {
      editor.off("transaction", syncEditable);
    };
  }, [editor]);

  return { isEditable, setIsEditable };
};
