import { useBreakpoint } from "../../hooks/useBreakpoint";
import { MobileBottomBar } from "./MobileBottomBar";
import { NoteTopChip } from "./NoteTopChip";

/**
 * Picks the top-bar chrome for the current viewport.
 *
 * Desktop (>= md): the floating :class:`NoteTopChip` replaces the old
 * desktop top bar on every route. Note actions appear in it only when
 * a note page registers them, so the same chip works on Home, Settings,
 * notes, etc.
 * Mobile (< md): Discord-style bottom bar that's always visible.
 *
 * :class:`DesktopTopBar` is kept in the tree for now (see the AppShell),
 * but the desktop route no longer renders it.
 */
export const TopBar: React.FC = () => {
  const { isMobile } = useBreakpoint();

  return isMobile ? <MobileBottomBar /> : <NoteTopChip />;
};
