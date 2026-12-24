import React, {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";

export type NavigationSelectionSource = "keyboard" | "mouse";

export interface KeyboardNavigationListRenderProps {
  /**
   * False after the user navigated with the keyboard until the mouse moves
   * far enough again. Items should ignore hover selection while disabled.
   */
  hoverEnabled: boolean;
  /** Select an item because the pointer entered it (respects the lock). */
  hoverIndex: (index: number) => void;
}

interface KeyboardNavigationListProps {
  /** Total number of selectable items in the list. */
  itemCount: number;
  selectedIndex: number;
  onSelectedIndexChange: (
    index: number,
    source: NavigationSelectionSource,
  ) => void;
  /** Called on Enter with the currently selected index. */
  onActivate?: (index: number) => void;
  /**
   * When true the component handles ArrowUp/ArrowDown/Enter on the
   * document. Set to false when the owning input handles those keys itself
   * (the component still locks hover and scrolls the selection into view).
   */
  keyboardEnabled?: boolean;
  /** Wrap around at the ends instead of clamping. Defaults to false. */
  wrap?: boolean;
  /** `scrollIntoView` block alignment. Defaults to "nearest". */
  scrollBlock?: "nearest" | "center";
  /** `scrollIntoView` behavior. Defaults to "smooth". */
  scrollBehavior?: ScrollBehavior;
  /** Applied to the scroll container. */
  sx?: SxProps<Theme>;
  children: (props: KeyboardNavigationListRenderProps) => React.ReactNode;
}

const ITEM_ATTRIBUTE = "data-navigation-index";
// Pointer travel required after a keyboard press before hover selection is
// re-enabled; small accidental mouse jitter should not steal the selection.
const MOUSE_UNLOCK_DISTANCE = 20;

/**
 * Scrollable list with arrow-key selection, automatic scroll-into-view and a
 * "mouse lock": once the user navigates with the keyboard, hovering rows does
 * not move the selection until the mouse actually moves. Items must carry a
 * `data-navigation-index={index}` attribute on their DOM element.
 */
export const KeyboardNavigationList = forwardRef<
  HTMLDivElement,
  KeyboardNavigationListProps
>(
  (
    {
      itemCount,
      selectedIndex,
      onSelectedIndexChange,
      onActivate,
      keyboardEnabled = true,
      wrap = false,
      scrollBlock = "nearest",
      scrollBehavior = "smooth",
      sx,
      children,
    },
    forwardedRef,
  ) => {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const [hoverEnabled, setHoverEnabled] = useState(true);
    const hoverEnabledRef = useRef(true);
    // Pointer position where the mouse lock started. `null` until the next
    // mousemove so we can compare against a real pointer position.
    const lockedPointerRef = useRef<{ x: number; y: number } | null>(null);

    const setContainerRef = useCallback(
      (node: HTMLDivElement | null) => {
        scrollRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );

    const lockHover = useCallback(() => {
      if (!hoverEnabledRef.current) return;
      hoverEnabledRef.current = false;
      lockedPointerRef.current = null;
      setHoverEnabled(false);
    }, []);

    // Keyboard navigation (even when the parent input handles the keys)
    // always locks mouse hover selection.
    useEffect(() => {
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          lockHover();
        }
      };
      document.addEventListener("keydown", handleKeyDown, true);
      return () => document.removeEventListener("keydown", handleKeyDown, true);
    }, [lockHover]);

    // Re-enable hover only once the pointer has moved meaningfully since
    // the lock started.
    useEffect(() => {
      const handleMouseMove = (event: MouseEvent) => {
        if (hoverEnabledRef.current) return;
        const locked = lockedPointerRef.current;
        if (!locked) {
          lockedPointerRef.current = { x: event.clientX, y: event.clientY };
          return;
        }
        if (
          Math.hypot(event.clientX - locked.x, event.clientY - locked.y) >
          MOUSE_UNLOCK_DISTANCE
        ) {
          lockedPointerRef.current = null;
          hoverEnabledRef.current = true;
          setHoverEnabled(true);
        }
      };
      window.addEventListener("mousemove", handleMouseMove);
      return () => window.removeEventListener("mousemove", handleMouseMove);
    }, []);

    // Keep the keyboard-selected row visible. Only scroll when selection is
    // driven by the keyboard (hoverEnabled is false); hovering a visible row
    // must not scroll the list under the pointer.
    useEffect(() => {
      if (hoverEnabled) return;
      const root = scrollRef.current;
      if (!root) return;
      const item = root.querySelector<HTMLElement>(
        `[${ITEM_ATTRIBUTE}="${selectedIndex}"]`,
      );
      item?.scrollIntoView?.({
        behavior: scrollBehavior,
        block: scrollBlock,
        inline: "nearest",
      });
    }, [selectedIndex, hoverEnabled, scrollBlock, scrollBehavior]);

    useEffect(() => {
      if (!keyboardEnabled) return;
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.defaultPrevented) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          lockHover();
          if (itemCount === 0) return;
          const delta = event.key === "ArrowDown" ? 1 : -1;
          let nextIndex: number;
          if (wrap) {
            nextIndex = (selectedIndex + delta + itemCount) % itemCount;
          } else {
            nextIndex = Math.min(
              Math.max(selectedIndex + delta, 0),
              itemCount - 1,
            );
          }
          if (nextIndex !== selectedIndex) {
            onSelectedIndexChange(nextIndex, "keyboard");
          }
          return;
        }
        if (event.key === "Enter" && onActivate) {
          onActivate(selectedIndex);
        }
      };
      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }, [
      keyboardEnabled,
      itemCount,
      selectedIndex,
      wrap,
      onSelectedIndexChange,
      onActivate,
      lockHover,
    ]);

    const hoverIndex = useCallback(
      (index: number) => {
        if (!hoverEnabledRef.current) return;
        if (index === selectedIndex) return;
        onSelectedIndexChange(index, "mouse");
      },
      [selectedIndex, onSelectedIndexChange],
    );

    return (
      <Box ref={setContainerRef} sx={sx}>
        {children({ hoverEnabled, hoverIndex })}
      </Box>
    );
  },
);

KeyboardNavigationList.displayName = "KeyboardNavigationList";

export default KeyboardNavigationList;
