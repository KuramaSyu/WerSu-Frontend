import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { CodeBlockLineMetrics } from "../nodeView/lineMetrics";

/**
 * Number of rendered rows each logical line occupies. Lines wider than
 * the block wrap, so a line can span more than one row and its gutter
 * cell must grow to keep the following numbers aligned.
 */
export const useLineRowCounts = (
  lines: string[],
  isEditable: boolean,
  containerRef: RefObject<HTMLDivElement | null>,
): number[] => {
  const [lineRowCounts, setLineRowCounts] = useState<number[]>([]);

  useEffect(() => {
    if (isEditable) return;
    const container = containerRef.current;
    const content = container?.querySelector<HTMLElement>(
      "[data-node-view-content-react]",
    );
    if (!content) return;

    const measure = () => {
      const counts: number[] = [];
      let offset = 0;
      for (const line of lines) {
        // An empty line still renders as a single (blank) row.
        if (line.length === 0) {
          counts.push(1);
        } else {
          const start = CodeBlockLineMetrics.locateTextOffset(content, offset);
          const end = CodeBlockLineMetrics.locateTextOffset(
            content,
            offset + line.length,
          );
          if (!start || !end) {
            counts.push(1);
          } else {
            counts.push(CodeBlockLineMetrics.countRenderedRows(start, end));
          }
        }
        offset += line.length + 1;
      }
      setLineRowCounts((previous) =>
        previous.length === counts.length &&
        previous.every((count, index) => count === counts[index])
          ? previous
          : counts,
      );
    };

    // Measure after layout so the rendered rows are final.
    const frame = window.requestAnimationFrame(measure);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(content);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [lines, isEditable, containerRef]);

  return lineRowCounts;
};
