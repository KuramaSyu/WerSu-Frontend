import { useLayoutEffect, useState } from "react";
import type { MutableRefObject } from "react";

/** Measures the chip's untransformed size so its outline stays exact. */
export const useChipSize = (
  chipRef: MutableRefObject<HTMLDivElement | null>,
  shownCorrection: unknown,
) => {
  const [chipSize, setChipSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const el = chipRef.current;
    if (!el) return;
    const update = () => {
      // offsetWidth/Height ignore the Grow transform, so the outline is
      // measured at its final size instead of mid-scale-in.
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      setChipSize((prev) =>
        prev.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [shownCorrection, chipRef]);

  return chipSize;
};
