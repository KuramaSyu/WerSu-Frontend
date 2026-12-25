import type { Editor } from "@tiptap/core";

export interface FormattingContextProps {
  editor: Editor;
  disabled: boolean;
}

export interface FormattingContext {
  id: string;
  /** Short label for the cluster (reserved for future section headers). */
  label: string;
  /** Higher priority wins when several contexts match. */
  priority: number;
  match: (editor: Editor) => boolean;
  Component: React.FC<FormattingContextProps>;
}
