import { describe, expect, it } from "vitest";
import {
  normalizeBlockNodesInParagraphs,
  normalizeTableCell,
  normalizeTables,
} from "./jsonNormalization";

describe("normalizeTableCell", () => {
  it("extracts image from paragraph", () => {
    const input = {
      type: "tableCell",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "image",
              attrs: {
                src: "/image.png",
              },
            },
            {
              type: "text",
              text: "Hello",
            },
          ],
        },
      ],
    };

    expect(normalizeTableCell(input)).toEqual({
      type: "tableCell",
      content: [
        {
          attrs: {
            src: "/image.png",
          },
          type: "image",
        },
        {
          content: [
            {
              type: "text",
              text: "Hello",
            },
          ],
          type: "paragraph",
        },
      ],
    });
  });

  it("keeps image-only paragraph as image", () => {
    const input = {
      type: "tableCell",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "image",
              attrs: {
                src: "/image.png",
              },
            },
          ],
        },
      ],
    };

    expect(normalizeTableCell(input)).toEqual({
      type: "tableCell",
      content: [
        {
          type: "image",
          attrs: {
            src: "/image.png",
          },
        },
      ],
    });
  });

  it("keeps normal paragraphs unchanged", () => {
    const input = {
      type: "tableCell",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hello",
            },
          ],
        },
      ],
    };

    expect(normalizeTableCell(input)).toEqual(input);
  });

  // Regression for the <br/> in cell bug: destructParagraph used to
  // flatten every paragraph into its inlines, which made the cell
  // multi-child and let `extension-table`'s renderTableToMarkdown leak
  // the U+001F cell-line separator into the cell text. Inline-only
  // paragraphs (text + hardBreak) must stay intact so the cell stays
  // a single child and the round-trip stays clean.
  it("keeps paragraphs with a hardBreak intact (no leak on <br/>)", () => {
    const input = {
      type: "tableCell",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "line one" },
            { type: "hardBreak" },
            { type: "text", text: "line two" },
          ],
        },
      ],
    };

    expect(normalizeTableCell(input)).toEqual(input);
  });
});

describe("normalizeTables", () => {
  it("normalizes nested table cells recursively", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                {
                  type: "tableCell",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "image",
                          attrs: {
                            src: "/image.png",
                          },
                        },
                        {
                          type: "text",
                          text: "Hello",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const result = normalizeTables(doc);

    expect(result.content?.[0].content?.[0].content?.[0]).toEqual({
      type: "tableCell",
      content: [
        {
          type: "image",
          attrs: {
            src: "/image.png",
          },
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hello",
            },
          ],
        },
      ],
    });
  });

  it("keeps the arrangement of text an image as is after destruction", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                {
                  type: "tableCell",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: "Hello1",
                        },
                        {
                          type: "image",
                          attrs: {
                            src: "/image.png",
                          },
                        },
                        {
                          type: "text",
                          text: "Hello2",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const result = normalizeTables(doc);
    expect(result.content?.[0].content?.[0].content?.[0]).toEqual({
      type: "tableCell",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hello1",
            },
          ],
        },
        {
          type: "image",
          attrs: {
            src: "/image.png",
          },
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hello2",
            },
          ],
        },
      ],
    });
  });
});

describe("normalizeBlockNodesInParagraphs", () => {
  const isBlockType = (type: string) => type === "image";

  it("lifts an image followed by text without a blank line into blocks", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "image", attrs: { src: "/api/attachments/image?key=abc" } },
            { type: "text", text: "\nb" },
          ],
        },
      ],
    };

    expect(normalizeBlockNodesInParagraphs(doc, isBlockType)).toEqual({
      type: "doc",
      content: [
        { type: "image", attrs: { src: "/api/attachments/image?key=abc" } },
        { type: "paragraph", content: [{ type: "text", text: "b" }] },
      ],
    });
  });

  it("splits text-image-text paragraphs into paragraph, image, paragraph", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "before\n" },
            { type: "image", attrs: { src: "http://x/a.png" } },
            { type: "text", text: "\nafter" },
          ],
        },
      ],
    };

    expect(normalizeBlockNodesInParagraphs(doc, isBlockType)).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "before" }] },
        { type: "image", attrs: { src: "http://x/a.png" } },
        { type: "paragraph", content: [{ type: "text", text: "after" }] },
      ],
    });
  });

  it("leaves inline nodes inside paragraphs untouched", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "see " },
            { type: "noteReference", attrs: { target: "n1" } },
          ],
        },
      ],
    };

    expect(normalizeBlockNodesInParagraphs(doc, isBlockType)).toEqual(doc);
  });
});
