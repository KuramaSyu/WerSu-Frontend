import { useCallback } from "react";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { useActiveNoteStore } from "../../zustand/editorStore";
import { useDraftStore } from "../../zustand/useDraftStore";

/**
 * Shared rich/source toggle for the note editor.
 *
 * Switching from rich to source snapshots the rich Markdown so the source
 * editor shows the full document (header included); switching back applies
 * the source buffer to the rich editor with `force` so its dedupe guard
 * does not skip the write.
 */
export function useSourceModeToggle() {
  const isRich = useEditorSettings((s) => s.viewMode === "rich");
  const setViewMode = useEditorSettings((s) => s.setViewMode);

  const toggle = useCallback(() => {
    const state = useActiveNoteStore.getState();
    if (useEditorSettings.getState().viewMode === "rich") {
      const markdown = state.getContent();
      const previous = state.sourceMarkdown;
      state.setSourceMarkdown(markdown);
      if (state.noteId) {
        useDraftStore.getState().markDraft(state.noteId, {
          changedChars: Math.abs(markdown.length - previous.length),
        });
      }
      setViewMode("source");
      return;
    }
    state.setContent(state.sourceMarkdown, true);
    setViewMode("rich");
  }, [setViewMode]);

  return {
    isRich,
    toggle,
    label: isRich ? "Swap to Source view" : "Swap to Rich editor",
  };
}
