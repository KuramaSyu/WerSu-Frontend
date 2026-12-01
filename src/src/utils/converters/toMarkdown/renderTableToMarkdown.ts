// Pure helpers shared by TableControlls.tsx and jsdom tests. Reimplements
// extension-table@3.26.x renderTableToMarkdown without collapseWhitespace
// so <br/>-separated cell lines survive a round-trip. Kept MUI-free.

// Render each cell child separately, join lines with <br/>, and
// collapse only intra-line whitespace. | is backslash-escaped so the
// cell splitter does not break on a literal pipe. Uses h.renderChild
// (not h.renderChildren) so a list child's own \n-separator is honoured.
export function assembleCellText(
  h: { renderChild: (n: unknown, i: number) => string },
  content: unknown,
): string {
  const children = Array.isArray(content) ? content : content ? [content] : [];
  if (children.length === 0) return "";
  const lines: string[] = [];
  for (let i = 0; i < children.length; i += 1) {
    const raw = h.renderChild(children[i], i);
    for (const part of raw.split(/\r?\n/)) {
      const cleaned = part.replace(/\s+/g, " ").trim().replace(/\|/g, "\\|");
      if (cleaned.length > 0) lines.push(cleaned);
    }
  }
  // Paragraph + inline latex children came from one paragraph (the
  // table-cell normalizer lifted the math out). Joining with <br/> would
  // split the cell line at the latex boundary, so use an empty join.
  if (children.length > 1 && isInlineStyleChildren(children)) {
    return lines.join("");
  }
  return lines.join("<br/>");
}

// True when the cell's block children are paragraphs + inline math.
function isInlineStyleChildren(children: unknown[]): boolean {
  let hasInlineMath = false;
  for (const c of children) {
    const type = (c as { type?: string })?.type;
    if (type === "inlineMath") {
      hasInlineMath = true;
    } else if (type !== "paragraph") {
      return false;
    }
  }
  return hasInlineMath;
}

// Reimplementation of extension-table@3.26.x renderTableToMarkdown.
//
// Serialization is intentionally "minimal": we only pay for alignment
// and dashes when the table is narrow enough for that to stay readable.
//
// 1. If every *unpadded* row fits in < MAX_TABLE_LINE_LENGTH chars, fully
//    align all cells and use exactly one dash per column-content char
//    (min 3) -- "only as much ----- as needed".
// 2. Otherwise, if the header alone fits, align only the header (padded to
//    max(3, header width)) and leave body values unpadded, so long values
//    do not accumulate trailing whitespace. Dashes match the header width.
// 3. Otherwise fall back to a bare-minimum table: no padding anywhere and
//    exactly three dashes per column.
const MAX_TABLE_LINE_LENGTH = 120;
const MIN_COLUMN_WIDTH = 3;

function padRight(value: string, width: number): string {
  return value + " ".repeat(Math.max(0, width - value.length));
}

function renderRow(cells: string[]): string {
  return `| ${cells.join(" | ")} |`;
}

function renderSeparator(widths: number[]): string {
  return renderRow(widths.map((w) => "-".repeat(w)));
}

export function renderWerSuTable(
  node: {
    content?: Array<{
      content?: Array<{
        type: string;
        attrs?: Record<string, unknown>;
        content?: unknown;
      }>;
    }> | null;
  },
  h: { renderChild?: (n: unknown, i: number) => string },
): string {
  if (!node.content || node.content.length === 0) return "";
  type Row = { text: string; isHeader: boolean }[];
  const rows: Row[] = [];
  for (const rowNode of node.content) {
    const cells: Row = [];
    if (rowNode.content) {
      for (const cellNode of rowNode.content) {
        cells.push({
          text: assembleCellText(
            { renderChild: h.renderChild ?? (() => "") },
            cellNode.content,
          ),
          isHeader: cellNode.type === "tableHeader",
        });
      }
    }
    rows.push(cells);
  }
  const columnCount = rows.reduce((max, r) => Math.max(max, r.length), 0);
  if (columnCount === 0) return "";

  const headerRow = rows[0];
  const hasHeader = headerRow.some((c) => c.isHeader);
  const headerTexts = new Array(columnCount)
    .fill(0)
    .map((_, i) => (hasHeader ? headerRow[i]?.text || "" : ""));
  const body = (hasHeader ? rows.slice(1) : rows).map((r) =>
    new Array(columnCount).fill(0).map((_, i) => r[i]?.text || ""),
  );

  // Widest content per column, including the header. Used for full alignment.
  const colWidths: number[] = headerTexts.map((t) =>
    Math.max(MIN_COLUMN_WIDTH, t.length),
  );
  for (const r of body) {
    for (let i = 0; i < columnCount; i += 1) {
      colWidths[i] = Math.max(colWidths[i], r[i].length);
    }
  }

  // Judge "row length" on the unpadded row, otherwise padding makes every
  // row the same width and the header check below could never be true.
  const rawLines = [headerTexts, ...body].map(renderRow);
  const allRowsShort = rawLines.every(
    (line) => line.length < MAX_TABLE_LINE_LENGTH,
  );

  const lines: string[] = [];
  if (allRowsShort) {
    // Full alignment. Dashes are exactly as wide as the column needs.
    lines.push(renderRow(headerTexts.map((t, i) => padRight(t, colWidths[i]))));
    lines.push(renderSeparator(colWidths));
    for (const r of body) {
      lines.push(renderRow(r.map((t, i) => padRight(t, colWidths[i]))));
    }
  } else {
    const headerLine = renderRow(headerTexts);
    if (headerLine.length < MAX_TABLE_LINE_LENGTH) {
      // Align the header to its own minimal width; body values stay unpadded.
      const headerWidths = headerTexts.map((t) =>
        Math.max(MIN_COLUMN_WIDTH, t.length),
      );
      lines.push(
        renderRow(headerTexts.map((t, i) => padRight(t, headerWidths[i]))),
      );
      lines.push(renderSeparator(headerWidths));
    } else {
      // Even the header is too long: bare minimum, three dashes per column.
      lines.push(headerLine);
      lines.push(
        renderSeparator(new Array(columnCount).fill(MIN_COLUMN_WIDTH)),
      );
    }
    for (const r of body) lines.push(renderRow(r));
  }

  return `\n${lines.join("\n")}\n`;
}