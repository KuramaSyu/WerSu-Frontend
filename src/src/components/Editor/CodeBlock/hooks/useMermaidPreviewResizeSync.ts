import { useEffect } from "react";
import type { RefObject } from "react";
import type { Editor } from "@tiptap/core";
import { syncCaretAfterPreviewResize } from "../../mermaid/mermaidPreviewResize";

/**
 * The preview renders asynchronously. It sits below the source, so the
 * code being edited never moves - but anything *below* the diagram does,
 * and a caret sitting there can be left painted at its old position.
 * Observe the box and re-write the DOM selection on each real size change
 * (see mermaidPreviewResize.ts).
 */
export const useMermaidPreviewResizeSync = (
  editor: Editor,
  isMermaid: boolean,
  previewContainerRef: RefObject<HTMLDivElement | null>,
): void => {
  useEffect(() => {
    const element = previewContainerRef.current;
    if (!isMermaid || !element || typeof ResizeObserver === "undefined") {
      return;
    }

    let lastHeight = element.getBoundingClientRect().height;
    const observer = new ResizeObserver((entries) => {
      const height =
        entries[0]?.contentRect.height ?? element.getBoundingClientRect().height;
      // Sub-pixel noise would only cause pointless selection rewrites.
      if (Math.abs(height - lastHeight) < 1) return;
      lastHeight = height;
      syncCaretAfterPreviewResize(editor);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [editor, isMermaid, previewContainerRef]);
};
