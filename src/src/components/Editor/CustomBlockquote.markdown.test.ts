// Round-trip guard for Obsidian-style callouts:
//
//   > [!info] Title
//   > Body
//
// and the foldable `[!warning]-` / `[!tip]+` variants.

// @vitest-environment jsdom

import "../../test/setup";

import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { CustomBlockquote } from "./CustomBlockquote";

const editors: Editor[] = [];

function editorWith(markdown: string): Editor {
  const editor = new Editor({
    extensions: [
      StarterKit.configure({
        blockquote: false,
        codeBlock: false,
        undoRedo: false,
      }),
      CustomBlockquote,
      Markdown,
    ],
  });
  editors.push(editor);
  editor.commands.setContent(markdown, { contentType: "markdown" });
  return editor;
}

interface CalloutInfo {
  callout: unknown;
  title: unknown;
  fold: unknown;
  variant: unknown;
  label: unknown;
  text: string;
}

function collectCallouts(editor: Editor): CalloutInfo[] {
  const callouts: CalloutInfo[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === "blockquote" && node.attrs.callout) {
      callouts.push({
        callout: node.attrs.callout,
        title: node.attrs.calloutTitle,
        fold: node.attrs.calloutFold,
        variant: node.attrs.calloutVariant,
        label: node.attrs.calloutLabel,
        text: node.textContent,
      });
    }
  });
  return callouts;
}

afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy());
});

describe("CustomBlockquote markdown callouts", () => {
  it("parses a titled callout and keeps the body separate from the title", () => {
    const editor = editorWith("> [!info] Useful context\n> Body text");

    expect(collectCallouts(editor)).toEqual([
      {
        callout: "info",
        title: "Useful context",
        fold: "none",
        variant: "obsidian",
        label: "info",
        text: "Body text",
      },
    ]);
  });

  it("parses a titleless callout", () => {
    const editor = editorWith("> [!warning]\n> Be careful");

    expect(collectCallouts(editor)).toEqual([
      {
        callout: "warning",
        title: "",
        fold: "none",
        variant: "obsidian",
        label: "warning",
        text: "Be careful",
      },
    ]);
  });

  it("maps error/danger aliases and GitHub-style uppercase markers", () => {
    const editor = editorWith("> [!CAUTION] Risk\n> Bad things");

    expect(collectCallouts(editor)[0]).toMatchObject({
      callout: "danger",
      title: "Risk",
      variant: "github",
      label: "CAUTION",
    });
    expect(
      collectCallouts(editorWith("> [!error]\n> Broken"))[0],
    ).toMatchObject({ callout: "danger", variant: "obsidian" });
  });

  it("preserves GitHub alerts with their original label and casing", () => {
    const markdown = ["> [!IMPORTANT] Remember", "> Keep this"].join("\n");

    expect(collectCallouts(editorWith(markdown))[0]).toMatchObject({
      callout: "important",
      variant: "github",
      label: "IMPORTANT",
    });
    expect(editorWith(markdown).getMarkdown().trim()).toBe(markdown);
  });

  it("round-trips MkDocs Material admonitions", () => {
    const markdown = [
      '!!! warning "Be careful"',
      "    Body text",
      "",
      "    - item",
    ].join("\n");

    expect(collectCallouts(editorWith(markdown))[0]).toMatchObject({
      callout: "warning",
      title: "Be careful",
      variant: "mkdocs",
      label: "warning",
    });
    expect(editorWith(markdown).getMarkdown().trim()).toBe(markdown);
  });

  it("round-trips Docusaurus admonitions", () => {
    const markdown = [
      ":::info Custom title",
      "Info body",
      "",
      "- item",
      ":::",
    ].join("\n");

    expect(collectCallouts(editorWith(markdown))[0]).toMatchObject({
      callout: "info",
      title: "Custom title",
      variant: "docusaurus",
      label: "info",
    });
    expect(editorWith(markdown).getMarkdown().trim()).toBe(markdown);
  });

  it("converts a fenced callout to Obsidian when a fold is added", () => {
    const editor = editorWith(":::danger\nBroken\n:::");
    editor.commands.setContent(
      {
        type: "doc",
        content: [
          {
            type: "blockquote",
            attrs: {
              callout: "danger",
              calloutTitle: "",
              calloutFold: "closed",
              calloutVariant: "docusaurus",
              calloutLabel: "danger",
            },
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Broken" }],
              },
            ],
          },
        ],
      },
      { contentType: "json" },
    );

    expect(editor.getMarkdown().trim()).toBe(
      ["> [!danger]-", "> Broken"].join("\n"),
    );
  });

  it("parses both fold directions", () => {
    const closed = editorWith("> [!warning]- Hidden\n> Secret");
    const open = editorWith("> [!tip]+ Visible\n> Shown");

    expect(collectCallouts(closed)[0]).toMatchObject({
      callout: "warning",
      title: "Hidden",
      fold: "closed",
    });
    expect(collectCallouts(open)[0]).toMatchObject({
      callout: "tip",
      title: "Visible",
      fold: "open",
    });
  });

  it("round-trips callouts back to the same Obsidian markdown", () => {
    const markdown = [
      "> [!info] Useful context",
      "> Body text",
      "",
      "> [!danger]- Broken build",
      "> Check the logs",
    ].join("\n");

    expect(editorWith(markdown).getMarkdown().trim()).toBe(markdown.trim());
  });

  it("keeps an untitled collapsible callout stable on a second round-trip", () => {
    const markdown = ["> [!tip]-", "> Hidden hint"].join("\n");
    const once = editorWith(markdown).getMarkdown().trim();
    expect(once).toBe(markdown);
    expect(editorWith(once).getMarkdown().trim()).toBe(once);
  });

  it("leaves ordinary blockquotes untouched", () => {
    const markdown = "> just a quote\n> second line";
    expect(editorWith(markdown).getMarkdown().trim()).toBe(markdown.trim());
    expect(collectCallouts(editorWith(markdown))).toEqual([]);
  });
});
