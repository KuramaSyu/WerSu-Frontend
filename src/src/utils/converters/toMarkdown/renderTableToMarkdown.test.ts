import { describe, expect, it } from "vitest";

import { renderWerSuTable } from "./renderTableToMarkdown";

function makeRow(cells: string[], isHeader: boolean) {
  return {
    content: cells.map((text) => ({
      type: isHeader ? "tableHeader" : "tableCell",
      content: [{ type: "paragraph", text }],
    })),
  };
}

function makeTable(header: string[], body: string[][]) {
  return {
    content: [makeRow(header, true), ...body.map((r) => makeRow(r, false))],
  };
}

const h = {
  renderChild: (node: unknown) =>
    (node as { text?: string } | undefined)?.text ?? "",
};

function render(table: ReturnType<typeof makeTable>): string {
  return renderWerSuTable(table as never, h as never);
}

function lines(markdown: string): string[] {
  return markdown.trim().split("\n");
}

describe("renderWerSuTable minimal serialization", () => {
  it("fully aligns short tables and only uses as many dashes as needed", () => {
    const md = render(makeTable(["a", "bb"], [["1", "2"]]));

    expect(md).toBe(
      [
        "",
        "| a   | bb  |",
        "| --- | --- |",
        "| 1   | 2   |",
        "",
      ].join("\n"),
    );
  });

  it("does not pad dash cells to a fixed width", () => {
    const md = render(makeTable(["x", "long"], [["a", "b"]]));

    expect(lines(md)).toEqual([
      "| x   | long |",
      "| --- | ---- |",
      "| a   | b    |",
    ]);
  });

  it("keeps full alignment while every unpadded row is below 120 chars", () => {
    // One column: the rendered raw row is `| ` + 115 + ` |` = 119 chars.
    const value = "x".repeat(115);
    const md = render(makeTable(["h"], [[value]]));
    const out = lines(md);

    expect(out).toHaveLength(3);
    // Header is padded to the full column width (115).
    expect(out[0]).toBe(`| h${" ".repeat(114)} |`);
    expect(out[1]).toBe(`| ${"-".repeat(115)} |`);
    expect(out[2]).toBe(`| ${value} |`);
    expect(out.every((line) => line.length === 119)).toBe(true);
  });

  it("aligns only the header when a row reaches 120 chars", () => {
    // Raw row length becomes 120, so full alignment is dropped.
    const value = "x".repeat(116);
    const md = render(makeTable(["h"], [[value]]));
    const out = lines(md);

    // Header is only padded to the minimum width of 3...
    expect(out[0]).toBe("| h   |");
    expect(out[1]).toBe("| --- |");
    // ...while the long body value gets no trailing padding at all.
    expect(out[2]).toBe(`| ${value} |`);
    expect(out[2].length).toBe(120);
  });

  it("sizes header-only dashes from the header, not from long body cells", () => {
    // 4 + 103 + 10 + 3 = 120 chars raw, so the table is not fully aligned.
    const long = "x".repeat(103);
    const narrow = "y".repeat(10);
    const md = render(makeTable(["Name", "Value"], [[long, narrow]]));
    const out = lines(md);

    expect(out[0]).toBe("| Name | Value |");
    expect(out[1]).toBe("| ---- | ----- |");
    expect(out[2]).toBe(`| ${long} | ${narrow} |`);
  });

  it("uses exactly three dashes per column when even the header is too long", () => {
    const header = "h".repeat(116); // `| ` + 116 + ` |` = 120 chars
    const md = render(makeTable([header], [["x"]]));
    const out = lines(md);

    expect(out[0]).toBe(`| ${header} |`);
    expect(out[1]).toBe("| --- |");
    expect(out[2]).toBe("| x |");
  });

  it("never adds trailing whitespace to body values in minimal modes", () => {
    const long = "x".repeat(116);
    const out = lines(render(makeTable(["h", "i"], [[long, "v"]])));

    // A short value in the second column must stay unpadded too.
    expect(out[2]).toBe(`| ${long} | v |`);
  });

  it("still escapes literal pipes inside cells", () => {
    const out = lines(render(makeTable(["a", "b"], [["x | y", "z"]])));

    expect(out[2]).toContain("x \\| y");
  });

  it("returns an empty string for empty tables", () => {
    expect(renderWerSuTable({ content: [] }, {})).toBe("");
    expect(renderWerSuTable({ content: [{ content: [] }] }, {})).toBe("");
  });
});
