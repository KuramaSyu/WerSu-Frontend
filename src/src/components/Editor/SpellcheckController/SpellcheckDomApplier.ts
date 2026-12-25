import type { Editor } from "@tiptap/core";

/**
 * Applies the note's language to the editable element and disables the
 * browser's native checker (which can only use one dictionary and would
 * duplicate the custom underlines).
 */
export class SpellcheckDomApplier {
  constructor(
    private readonly editor: Editor,
    private readonly language: string,
  ) {}

  apply = (): void => {
    if (this.editor.isDestroyed) return;
    const dom = this.editor.view.dom;
    dom.setAttribute("spellcheck", "false");
    dom.setAttribute("lang", this.language);
  };

  /** Subscribes to editor creation and returns a cleanup function. */
  attach(): () => void {
    this.apply();
    this.editor.on("create", this.apply);
    return () => {
      this.editor.off("create", this.apply);
    };
  }
}
