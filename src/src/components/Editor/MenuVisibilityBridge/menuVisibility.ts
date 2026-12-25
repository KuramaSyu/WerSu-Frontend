import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { CellSelection } from "@tiptap/pm/tables";
import { useEditorTableSelectionStore } from "../../../zustand/editorTableSelectionStore";
import { analyseSelection } from "../BubbleMenus/bubbleMenuStrategies";

/**
 * O(1) check for whether the text-selection bubble menu may be shown.
 * Whitespace-only selection is filtered by the BubbleMenu plugin itself.
 * `isPointerDown` short-circuits to false so the menu only appears after
 * the user has released the mouse.
 */
export class MenuVisibilityEvaluator {
  constructor(
    private readonly editor: Editor,
    private readonly enabled: boolean,
    private readonly isPointerDown: boolean,
  ) {}

  isVisible(): boolean {
    const { editor, enabled, isPointerDown } = this;
    if (!enabled || !editor.isEditable) return false;
    if (!editor.isFocused) return false;
    if (isPointerDown) return false;
    const selection = editor.state.selection;
    if (selection instanceof CellSelection) return true;
    if (selection instanceof NodeSelection) return false;
    const { from, to, empty } = selection;
    if (empty || from === to) return false;
    return true;
  }
}

/**
 * Pushes the table-selection summary into its store. Called on every
 * selectionUpdate; the store's default state means we can skip pushes
 * when nothing changed.
 */
export class TableSelectionPublisher {
  constructor(private readonly editor: Editor) {}

  publish(): void {
    const analysis = analyseSelection(this.editor.state);
    const store = useEditorTableSelectionStore.getState();
    if (analysis.kind === "tableRow" && analysis.cell) {
      store.setSelection({
        isFullRow: true,
        isFullColumn: false,
        isMultiTable: false,
        rowIndices: analysis.cell.rowIndices,
        columnIndices: analysis.cell.columnIndices,
      });
      return;
    }
    if (analysis.kind === "tableColumn" && analysis.cell) {
      store.setSelection({
        isFullRow: false,
        isFullColumn: true,
        isMultiTable: false,
        rowIndices: analysis.cell.rowIndices,
        columnIndices: analysis.cell.columnIndices,
      });
      return;
    }
    if (analysis.kind === "tableBlock" || analysis.kind === "tableCell") {
      store.setSelection({
        isFullRow: false,
        isFullColumn: false,
        isMultiTable: false,
        rowIndices: analysis.cell?.rowIndices ?? [],
        columnIndices: analysis.cell?.columnIndices ?? [],
      });
      return;
    }
    // Empty / text / multi-table: reset so the bubble menu's table
    // strategies do not see stale data.
    store.reset();
  }
}
