import type { Editor } from "@tiptap/core";
import useInfoStore, { SnackbarUpdateImpl } from "../../../zustand/InfoStore";

/** Parses / extracts markdown for the modal editor with UI error reporting. */
export class NoteMarkdownBridge {
  constructor(private readonly editor: Editor | null) {}

  parseAndSet(content: string): void {
    const { setMessage } = useInfoStore.getState();
    if (!this.editor || !this.editor.markdown) {
      setMessage(
        new SnackbarUpdateImpl(
          "Editor or MarkdownManager not available",
          "error",
        ),
      );
      return;
    }

    try {
      this.editor.commands.setContent(content, { contentType: "markdown" });
    } catch (err) {
      console.error(err);
      setMessage(
        new SnackbarUpdateImpl(
          `Error parsing markdown: ${
            err instanceof Error ? err.message : String(err)
          }`,
          "error",
        ),
      );
    }
  }

  getMarkdown(): string {
    if (!this.editor) return "";
    try {
      return this.editor.getMarkdown();
    } catch {
      return this.editor.getText();
    }
  }
}
