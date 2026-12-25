import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { pickFormattingContext } from "../controls/registry";

/** Selection-dependent flags consumed by the formatting panel buttons. */
export const useFormattingPanelFlags = (editor: Editor | null) =>
  useEditorState({
    editor,
    selector: (ctx) => {
      const e = ctx.editor;
      if (!e) {
        return null;
      }
      return {
        isBold: e.isActive("bold"),
        isItalic: e.isActive("italic"),
        isStrike: e.isActive("strike"),
        isCode: e.isActive("code"),
        isHighlight: e.isActive("highlight"),
        headingLevel: e.isActive("heading", { level: 1 })
          ? 1
          : e.isActive("heading", { level: 2 })
            ? 2
            : e.isActive("heading", { level: 3 })
              ? 3
              : 0,
        isBulletList: e.isActive("bulletList"),
        isOrderedList: e.isActive("orderedList"),
        isTaskList: e.isActive("taskList"),
        isBlockquote: e.isActive("blockquote"),
        activeContextId: pickFormattingContext(e)?.id ?? null,
      };
    },
  });
