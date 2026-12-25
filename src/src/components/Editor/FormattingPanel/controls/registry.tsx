import type { Editor } from "@tiptap/core";
import type { FormattingContext } from "./types";
import { getSelectedImage } from "../../imageSelection";
import { ImageTools } from "./ImageTools";
import { TableTools } from "./TableTools";
import { CodeBlockTools } from "./CodeBlockTools";
import { ListTools } from "./ListTools";
import { BlockquoteTools } from "./BlockquoteTools";


// ---------------------------------------------------------------------------
// Registry (order = priority order)
// ---------------------------------------------------------------------------

// eslint-disable-next-line react-refresh/only-export-components
export const FORMATTING_CONTEXTS: readonly FormattingContext[] = [
  {
    id: "image",
    label: "Image",
    priority: 100,
    match: (editor) => getSelectedImage(editor) !== null,
    Component: ImageTools,
  },
  {
    id: "table",
    label: "Table",
    priority: 80,
    match: (editor) => editor.isActive("table"),
    Component: TableTools,
  },
  {
    id: "codeBlock",
    label: "Code block",
    priority: 70,
    match: (editor) => editor.isActive("codeBlock"),
    Component: CodeBlockTools,
  },
  {
    id: "list",
    label: "List",
    priority: 60,
    match: (editor) =>
      editor.isActive("bulletList") ||
      editor.isActive("orderedList") ||
      editor.isActive("taskList"),
    Component: ListTools,
  },
  {
    id: "blockquote",
    label: "Quote",
    priority: 55,
    match: (editor) => editor.isActive("blockquote"),
    Component: BlockquoteTools,
  },
];

const PRIORITY_ORDERED_CONTEXTS = [...FORMATTING_CONTEXTS].sort(
  (a, b) => b.priority - a.priority,
);

/** Returns the most specific context that applies to the selection. */
// eslint-disable-next-line react-refresh/only-export-components
export function pickFormattingContext(
  editor: Editor,
): FormattingContext | null {
  return (
    PRIORITY_ORDERED_CONTEXTS.find((context) => context.match(editor)) ?? null
  );
}
