// Writes editorMenuStore.isTextSelectionMenuOpen from selectionUpdate /
// focus / blur / awareness change, plus the table-selection summary the
// bubble menu strategies read. Also tracks the pointer state: while a drag
// is in progress, the bubble menu stays hidden so it does not flicker
// alongside the live selection rect. See tiptap-perf-flushSync memory.

import { memo, useEffect } from "react";
import type { Editor } from "@tiptap/core";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { useEditorMenuStore } from "../../../zustand/editorMenuStore";
import { useEditorTableSelectionStore } from "../../../zustand/editorTableSelectionStore";
import { logRerender } from "../../../pages/NotePage/editorRenderLog";
import {
  MenuVisibilityEvaluator,
  TableSelectionPublisher,
} from "./menuVisibility";

export interface MenuVisibilityBridgeProps {
  editor: Editor | null;
  provider: HocuspocusProvider | null;
  enabled?: boolean;
}

const MenuVisibilityBridgeImpl: React.FC<MenuVisibilityBridgeProps> = ({
  editor,
  provider,
  enabled = true,
}) => {
  logRerender("MenuVisibilityBridge", { hasEditor: !!editor, enabled });
  const setTextSelectionMenuOpen = useEditorMenuStore(
    (state) => state.setTextSelectionMenuOpen,
  );
  const setPointerDown = useEditorMenuStore((state) => state.setPointerDown);

  useEffect(() => {
    if (!editor) {
      setTextSelectionMenuOpen(false);
      useEditorTableSelectionStore.getState().reset();
      return;
    }
    const tablePublisher = new TableSelectionPublisher(editor);
    const sync = () => {
      const { isPointerDown } = useEditorMenuStore.getState();
      setTextSelectionMenuOpen(
        new MenuVisibilityEvaluator(editor, enabled, isPointerDown).isVisible(),
      );
      tablePublisher.publish();
    };
    editor.on("selectionUpdate", sync);
    editor.on("focus", sync);
    editor.on("blur", sync);
    sync();
    return () => {
      editor.off("selectionUpdate", sync);
      editor.off("focus", sync);
      editor.off("blur", sync);
      setTextSelectionMenuOpen(false);
      useEditorTableSelectionStore.getState().reset();
    };
  }, [editor, enabled, setTextSelectionMenuOpen]);

  // For awareness changes that don't trigger selectionUpdate (remote-only moves).
  useEffect(() => {
    const awareness = provider?.awareness;
    if (!awareness || !editor) return;
    const tablePublisher = new TableSelectionPublisher(editor);
    const sync = () => {
      const { isPointerDown } = useEditorMenuStore.getState();
      setTextSelectionMenuOpen(
        new MenuVisibilityEvaluator(editor, enabled, isPointerDown).isVisible(),
      );
      tablePublisher.publish();
    };
    awareness.on("change", sync);
    return () => awareness.off("change", sync);
  }, [provider, editor, enabled, setTextSelectionMenuOpen]);

  // Pointer-state tracking. Listens on the editor's DOM for pointerdown
  // (so a click that started outside the editor doesn't toggle us) and on
  // `window` for pointerup (so a release that ends outside the editor
  // still clears the flag).
  //
  // `editor.view` throws until `EditorContent` has attached the view
  // ("The editor view is not available"), and this bridge is a sibling
  // that mounts *before* it. Attach on TipTap's `mount` event instead of
  // assuming the view already exists.
  useEffect(() => {
    if (!editor) return;

    const onPointerDown = (event: PointerEvent) => {
      // The event is already routed through ProseMirror's own selection
      // logic; we only care about the side effect of hiding the bubble
      // menu until release.
      if (event.button !== 0) return;
      setPointerDown(true);
    };
    const onPointerUp = () => {
      const wasDown = useEditorMenuStore.getState().isPointerDown;
      if (!wasDown) return;
      setPointerDown(false);
      // Re-run the visibility check immediately so the menu pops in on
      // release without waiting for a stray selectionUpdate.
      setTextSelectionMenuOpen(
        new MenuVisibilityEvaluator(editor, enabled, false).isVisible(),
      );
    };
    const onPointerCancel = () => setPointerDown(false);
    const onBlur = () => setPointerDown(false);

    let detachDom: (() => void) | undefined;

    const attach = (): void => {
      if (detachDom) return;
      let dom: HTMLElement | undefined;
      try {
        dom = editor.view?.dom as HTMLElement | undefined;
      } catch {
        // View not mounted yet: retry on the `mount` event below.
        dom = undefined;
      }
      if (!dom) return;

      dom.addEventListener("pointerdown", onPointerDown);
      dom.addEventListener("blur", onBlur);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
      detachDom = () => {
        dom.removeEventListener("pointerdown", onPointerDown);
        dom.removeEventListener("blur", onBlur);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
      };
    };

    attach();
    editor.on("mount", attach);
    return () => {
      editor.off("mount", attach);
      detachDom?.();
    };
  }, [editor, enabled, setPointerDown, setTextSelectionMenuOpen]);

  return null;
};

export const MenuVisibilityBridge = memo(MenuVisibilityBridgeImpl);
