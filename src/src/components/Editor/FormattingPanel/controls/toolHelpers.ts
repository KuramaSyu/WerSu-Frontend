import type { Editor } from "@tiptap/core";

/**
 * Finds the node that encloses the current selection and deletes it.
 * Used to remove a whole list/code block rather than only its text.
 */
export function deleteEnclosingNode(editor: Editor, typeName: string): void {
  const { $from } = editor.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === typeName) {
      const from = $from.before(depth);
      editor
        .chain()
        .focus()
        .deleteRange({ from, to: from + node.nodeSize })
        .run();
      return;
    }
  }
}

export function enclosingNodeText(editor: Editor, typeName: string): string {
  const { $from } = editor.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === typeName) return node.textContent;
  }
  return "";
}

// add-* tints primary, delete-* tints error, otherwise neutral. The
// rail only ever uses the primary accent; delete keeps its error tint.
export function commandPaletteKey(id: string): "primary" | "error" | null {
  if (id.startsWith("add-")) return "primary";
  if (id.startsWith("delete-")) return "error";
  return null;
}

export function copyToClipboard(text: string): void {
  if (!text || !navigator.clipboard?.writeText) return;
  void navigator.clipboard.writeText(text);
}
