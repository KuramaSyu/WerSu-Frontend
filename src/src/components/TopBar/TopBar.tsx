import { useBreakpoint } from "../../hooks/useBreakpoint";
import { MobileBottomBar } from "./MobileBottomBar";

/**
 * Picks the top-bar chrome for the current viewport.
 *
 * Desktop (>= md): nothing. The floating top chip is gone; the shelf
 * switcher, the page actions (Save / Share / ...) and the user profile
 * all live in the left rail's fixed bottom dock (`RailBottomDock`), and
 * the page canvas runs to the top edge of the viewport.
 *
 * Mobile (< md): Discord-style bottom bar that's always visible.
 *
 * :class:`DesktopTopBar` is kept in the tree for now (see the AppShell),
 * but no route renders it.
 */
export const TopBar: React.FC = () => {
  const { isMobile } = useBreakpoint();

  return isMobile ? <MobileBottomBar /> : null;
};
