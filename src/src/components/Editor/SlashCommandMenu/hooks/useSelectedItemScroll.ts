import { useEffect, useRef } from "react";

/**
 * Keeps the highlighted menu item scrolled into view while navigating
 * with the arrow keys. The list has a fixed max height, so without this
 * the selection can move off-screen inside the scroll container.
 */
export const useSelectedItemScroll = <T extends HTMLElement = HTMLDivElement>(
  selectedIndex: number,
) => {
  const selectedItemRef = useRef<T | null>(null);
  useEffect(() => {
    selectedItemRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);
  return selectedItemRef;
};
