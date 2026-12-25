/** A concrete DOM text node + offset inside it. */
export interface TextNodeLocation {
  node: Node;
  offset: number;
}

/**
 * DOM layout helpers used to align the line-number gutter with wrapped
 * code lines in read-only mode.
 */
export class CodeBlockLineMetrics {
  /**
   * Count how many visual rows a single logical line spans. Falls back to
   * one row when the environment has no layout engine (e.g. jsdom).
   */
  static countRenderedRows(
    start: TextNodeLocation,
    end: TextNodeLocation,
  ): number {
    try {
      const range = document.createRange();
      range.setStart(start.node, start.offset);
      range.setEnd(end.node, end.offset);
      // Inline spans can yield more than one rect per visual row, so count
      // distinct row tops rather than raw rect count.
      const tops = new Set(
        Array.from(range.getClientRects()).map((rect) => Math.round(rect.top)),
      );
      return Math.max(1, tops.size);
    } catch {
      return 1;
    }
  }

  /**
   * Map a global character offset in the code text to a concrete text
   * node/offset pair. Syntax highlighting splits a block into many
   * spans, so a logical line is rarely a single text node.
   */
  static locateTextOffset(root: Node, target: number): TextNodeLocation | null {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let remaining = target;
    let node = walker.nextNode();
    while (node) {
      const length = node.textContent?.length ?? 0;
      if (remaining <= length) return { node, offset: remaining };
      remaining -= length;
      node = walker.nextNode();
    }
    return null;
  }
}
