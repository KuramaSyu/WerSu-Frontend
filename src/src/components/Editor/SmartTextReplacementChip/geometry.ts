import type { Editor } from "@tiptap/core";
import { posToDOMRect } from "@tiptap/core";
import type { VirtualElement } from "@floating-ui/react";
import type { SmartTextCorrection } from "../SmartTextReplacement";

/** Computes the anchor rect and virtual element for a correction chip. */
export class SmartTextCorrectionAnchor {
  static rectFor(
    editor: Editor,
    correction: SmartTextCorrection,
  ): DOMRect | null {
    if (correction.kind === "divider") {
      const node = editor.view.nodeDOM(correction.from) as HTMLElement | null;
      if (node) return node.getBoundingClientRect();
    }
    return posToDOMRect(editor.view, correction.from, correction.to);
  }

  static toVirtualElement(rect: DOMRect | null): VirtualElement | null {
    if (!rect) return null;
    return {
      getBoundingClientRect: () => rect,
      getClientRects: () => [rect],
    };
  }
}
