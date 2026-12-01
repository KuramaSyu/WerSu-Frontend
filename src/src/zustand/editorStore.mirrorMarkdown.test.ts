// Tier-1 tests for mirroring rich-editor changes into the source buffer.
//
// View-mode task ticks update the ProseMirror document directly. They
// never pass through the source editor, so the source buffer has to be
// updated explicitly: opening write mode seeds a fresh collab Y.Doc
// from that buffer, and a stale value would drop the tick.

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Editor } from "@tiptap/core";
import { useActiveNoteStore } from "./editorStore";

const schema = {} as Editor["schema"];

function stubEditor(markdown: string): Editor {
  return {
    schema,
    isDestroyed: false,
    storage: {
      markdown: {
        manager: {
          parse: (input: string) => ({
            type: "doc",
            content: input
              ? [{ type: "paragraph", content: [{ type: "text", text: input }] }]
              : [],
          }),
        },
      },
    },
    commands: { setContent: vi.fn() },
    getMarkdown: () => markdown,
  } as unknown as Editor;
}

beforeEach(() => {
  useActiveNoteStore.setState({
    noteId: "note-1",
    editor: null,
    ydoc: null,
    title: "Title",
    sourceMarkdown: "- [ ] A",
    headerImageMarkdown: null,
    isSaving: false,
    onNoteUpdated: null,
  });
  // setEditor resets the store's write dedupe, so every test starts clean.
  useActiveNoteStore.getState().setEditor(stubEditor("- [x] A"));
  useActiveNoteStore.getState().setSourceMarkdown("- [ ] A");
});

describe("useActiveNoteStore.mirrorEditorMarkdown", () => {
  it("updates the source buffer with the editor's current markdown", () => {
    useActiveNoteStore.getState().mirrorEditorMarkdown("- [x] A");

    expect(useActiveNoteStore.getState().sourceMarkdown).toBe("- [x] A");
  });

  it("does not claim the markdown as already written", async () => {
    useActiveNoteStore.getState().mirrorEditorMarkdown("- [x] A");

    // A later seed of the same markdown must still reach the editor.
    useActiveNoteStore.getState().setContent("- [x] A");
    await Promise.resolve();

    const editor = useActiveNoteStore.getState().editor!;
    expect(editor.commands.setContent).toHaveBeenCalledTimes(1);
  });

  it("keeps the header image separate from the editor body", () => {
    useActiveNoteStore
      .getState()
      .mirrorEditorMarkdown("![HeaderImage](https://x/y.png)\n\n- [x] A");

    const state = useActiveNoteStore.getState();
    expect(state.headerImageMarkdown).toBe(
      "![HeaderImage](https://x/y.png)",
    );
    expect(state.sourceMarkdown).toBe(
      "![HeaderImage](https://x/y.png)\n\n- [x] A",
    );
  });
});
