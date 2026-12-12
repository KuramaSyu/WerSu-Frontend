import { Divider, Slide } from "@mui/material";
import { useLocation } from "react-router-dom";
import { M1, M2, M3, TOP_BAR_ELEVATION } from "../../statics";
import { useLayout } from "../../LayoutProvider";
import { useThemeStore } from "../../zustand/useThemeStore";
import { TranslucentPaper } from "../TranslucentPaper";
import { ShelfMenu } from "./ShelfMenu";
import { TopBarRightCluster } from "./TopBarRightCluster";

/**
 * Floating desktop chrome shown instead of the regular top bar.
 *
 * It is intentionally a thin wrapper around the existing
 * :class:`ShelfMenu` and :class:`TopBarRightCluster` (action slots,
 * avatar, user menu) so the same components keep working without a
 * second implementation. Note pages register their Save / Share icons
 * into the same slots, which is why the chip carries them while a note
 * is open (view or edit).
 *
 * The chip is fixed to the top-right corner and lets the page canvas
 * extend all the way to the top of the viewport.
 *
 * Temporary experiment: the top bar's hide/show state is still driven
 * by the AppShell, it is just not rendered for now. The chip follows
 * the same `showTopPanel` state, so scrolling down hides it and
 * hovering the top strip reveals it again.
 */
export const NoteTopChip: React.FC = () => {
  const { showTopPanel } = useLayout();
  const { theme } = useThemeStore();
  const { pathname } = useLocation();
  // Home is the shelf/books overview, so its chip spells out the active
  // shelf name. Everywhere else the trigger collapses to just the icon
  // to keep the chip compact.
  const showShelfName = pathname === "/";

  return (
    <Slide
      appear={false}
      direction="down"
      in={showTopPanel}
      timeout={theme.transitions.duration.standard}
      easing={{
        enter: theme.transitions.easing.easeInOut,
        exit: theme.transitions.easing.easeInOut,
      }}
    >
      <TranslucentPaper
        component="nav"
        aria-label="Note actions"
        elevation={TOP_BAR_ELEVATION}
        sx={{
          position: "fixed",
          top: M2,
          right: M3,
          zIndex: (t) => t.zIndex.appBar,
          display: "flex",
          alignItems: "center",
          gap: M1,
          px: M2,
          // The home chip carries the shelf name and is the tallest
          // header chrome; trim its vertical padding so it stays slim.
          py: showShelfName ? 0 : 0.25,
          "& .MuiIconButton-root": showShelfName ? { p: 0 } : undefined,
          borderRadius: 999,
          border: `1px solid ${theme.palette.divider}`,
          boxShadow: theme.shadows[6],
          transition: theme.transitions.create([
            "background-color",
            "border-color",
          ]),
        }}
      >
        <ShelfMenu iconOnly={!showShelfName} />
        <Divider orientation="vertical" flexItem sx={{ my: 1, opacity: 0.5 }} />
        <TopBarRightCluster />
      </TranslucentPaper>
    </Slide>
  );
};
