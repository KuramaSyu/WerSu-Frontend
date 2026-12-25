import { useEffect, useMemo, useState } from "react";
import type { Editor } from "@tiptap/core";
import type { VirtualElement } from "@floating-ui/react";
import type { SmartTextCorrection } from "../../SmartTextReplacement";
import { SmartTextCorrectionAnchor } from "../geometry";

/** Tracks the DOM rect of the current correction while the chip is visible. */
export const useChipAnchorRect = (
  editor: Editor,
  correction: SmartTextCorrection | null,
  visible: boolean,
): VirtualElement | null => {
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!visible || !correction) return;

    const update = () => {
      if (editor.isDestroyed) return;
      try {
        setRect(SmartTextCorrectionAnchor.rectFor(editor, correction));
      } catch {
        setRect(null);
      }
    };

    update();
    editor.on("transaction", update);
    editor.on("selectionUpdate", update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      editor.off("transaction", update);
      editor.off("selectionUpdate", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [editor, visible, correction]);

  return useMemo(
    () => SmartTextCorrectionAnchor.toVirtualElement(visible ? rect : null),
    [visible, rect],
  );
};
