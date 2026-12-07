// Round-trip guard for Confluence/Jira-style status tokens such as
// `(-)`, `(x)`, `(/)`, and `(i)`. They must parse into inline icon nodes
// and serialize back to the same token text.

// @vitest-environment jsdom

import "../../test/setup";

import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { StatusIcon } from "./StatusIcon";

const editors: Editor[] = [];

function editorWith(markdown: string): Editor {
  const editor = new Editor({
    extensions: [
      StarterKit.configure({ codeBlock: false, undoRedo: false }),
      StatusIcon,
      Markdown,
    ],
  });
  editors.push(editor);
  editor.commands.setContent(markdown, { contentType: "markdown" });
  return editor;
}

function collectKinds(editor: Editor): string[] {
  const kinds: string[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === "statusIcon") {
      kinds.push(String(node.attrs.kind ?? ""));
    }
  });
  return kinds;
}

afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy());
});

describe("StatusIcon markdown round-trip", () => {
  it("parses every supported token into its icon node", () => {
    const editor = editorWith("remove (-) cancel (x) check (/) info (i)");
    expect(collectKinds(editor)).toEqual([
      "remove",
      "cancel",
      "check",
      "info",
    ]);
  });

  it("serializes icon nodes back to the original tokens", () => {
    const markdown = "remove (-) cancel (x) check (/) info (i)";
    expect(editorWith(markdown).getMarkdown()).toBe(markdown);
  });

  it("is stable across a second round-trip", () => {
    const once = editorWith("(-) (x) (/) (i)").getMarkdown();
    expect(editorWith(once).getMarkdown()).toBe(once);
  });
});
