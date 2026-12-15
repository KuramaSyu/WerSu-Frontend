import type { ReactNode } from "react";
import { Box, IconButton, Stack, Tooltip, alpha } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";
import { useLayout } from "../../LayoutProvider";
import { useThemeStore } from "../../zustand/useThemeStore";
import { useSearchNotesStore } from "../../zustand/useSearchNotesStore";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { M1, M2, MOBILE_DRAWER_WIDTH, RAIL_ELEVATION } from "../../statics";
import { panelIconButtonSx, panelIconSvgSx } from "./panelIconStyles";
import { SearchBar } from "../search/SearchBar";
import { Hourglass } from "../Hourglass";
import { TranslucentPaper } from "../TranslucentPaper";
import { PanelEdgeHandle } from "../Panels/PanelEdgeHandle";
import { MobileDrawerBackdrop } from "../Panels/MobileDrawerBackdrop";
import { RailBottomDock } from "./RailBottomDock";

/**
 * Opacity of everything painted inside the rail while the pointer is
 * elsewhere. Blending the whole subtree toward the surface behind it
 * mutes every colour (text, icons, chips, cards) in one place, in both
 * light and dark themes, without turning into a hard grey.
 */
const RAIL_INACTIVE_OPACITY = 0.55;

export interface LeftRailProps {
  /** Mounted left-rail content (whatever the current route put there). */
  children: ReactNode;
}

/**
 * Owns the entire left side rail:
 *
 *   - Search shortcut icon when collapsed.
 *   - Scrolling content area when open.
 *   - A small collapse / expand handle centred on its right border.
 *
 * The WerSu wordmark, search bar, notifications bell, avatar, and
 * the panel show / hide toggles live in the AppShell's top panel
 * (which paints `background.default` to match the rail). This
 * component is just the column under it.
 *
 * The rail background is `background.default`; the rail's `Paper`
 * content (e.g. `UpperPanel`) is responsible for its own surface and
 * elevation.
 *
 * Width is driven entirely by the parent grid track (AppShell's
 * `grid-template-columns`); this component does not animate its own
 * width.
 */
export const LeftRail: React.FC<LeftRailProps> = ({ children }) => {
  const { leftPanelOpen, setLeftPanelOpen, setLeftPanelUserOverride } =
    useLayout();
  const { theme } = useThemeStore();
  const { isMobile } = useBreakpoint();
  const navigate = useNavigate();

  const isCollapsed = !leftPanelOpen;

  // Routes without a left panel render nothing at all. On mobile the
  // rail is out of the grid flow, so it would otherwise paint an empty
  // fixed drawer over the canvas.
  if (isMobile && children === null) {
    return null;
  }

  // In-context second way to collapse / expand the rail, floating on
  // the right border. This is purely additive: the top-bar
  // `<LeftPanelToggle />` keeps working exactly as before, and this
  // handle marks the user override the same way.
  const handleToggle = () => {
    setLeftPanelOpen(!leftPanelOpen);
    setLeftPanelUserOverride(true);
  };

  return (
    <>
      <MobileDrawerBackdrop
        open={isMobile && leftPanelOpen}
        onClose={() => setLeftPanelOpen(false)}
      />
      <Box
        sx={{
          // Mobile: escape the grid and slide over the canvas as a
          // drawer. Desktop: a normal grid column whose width is owned
          // by AppShell.
          gridColumn: "1",
          position: isMobile ? "fixed" : "relative",
          top: isMobile ? 0 : undefined,
          left: isMobile ? 0 : undefined,
          bottom: isMobile ? 0 : undefined,
          width: isMobile ? MOBILE_DRAWER_WIDTH : undefined,
          transform: isMobile
            ? `translateX(${leftPanelOpen ? "0" : "-100%"})`
            : undefined,
          transition: isMobile
            ? theme.transitions.create("transform", {
                duration: theme.transitions.duration.standard,
                easing: theme.transitions.easing.easeInOut,
              })
            : undefined,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
          zIndex: isMobile ? (t) => t.zIndex.appBar + 1 : 2,
          boxShadow: isMobile && leftPanelOpen ? theme.shadows[8] : undefined,
        }}
      >
        <TranslucentPaper
          elevation={RAIL_ELEVATION}
          square
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            backgroundColor: theme.palette.background.default,
            overflow: "hidden",
            minWidth: 0,
            zIndex: 1,
            borderRight: `1px solid ${theme.palette.divider}`,
          }}
        >
          {/* Every colour inside the rail is muted until the pointer is
            over it. This wrapper fades the content toward the rail's
            own surface -- `backgroundColor` is painted on the
            `TranslucentPaper` above, so it keeps its colour and only
            the content loses luminance. */}
          <Box
            sx={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
              minWidth: 0,
              // The hover-mute reads poorly on touch; keep the drawer at
              // full opacity on mobile.
              // DISABLED on-hover for now
              // opacity: isMobile ? 1 : RAIL_INACTIVE_OPACITY,
              // transition: theme.transitions.create("opacity"),
              // "&:hover": { opacity: 1 },
            }}
          >
            {/* Brand + search now live in the left rail instead of the
              top bar. Search stays mounted even while collapsed: its
              overlay is portalled out, so the compact icon below can
              open it with Ctrl+K / a tap and the dialog still has a
              host. */}
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 1,
                pl: M1,
                pr: M2,
                pt: M2,
                pb: 1,
                flexShrink: 0,
              }}
            >
              <Stack
                direction="row"
                spacing={0.75}
                onClick={() => navigate("/")}
                sx={{
                  alignItems: "center",
                  flexShrink: 0,
                  cursor: "pointer",
                  userSelect: "none",
                  borderRadius: 1.5,
                  px: 0.5,
                  py: 0.25,
                  transition: (t) =>
                    t.transitions.create("background-color", {
                      duration: t.transitions.duration.shortest,
                    }),
                  "&:hover": {
                    backgroundColor: alpha(
                      theme.palette.primary.main,
                      theme.palette.mode === "dark" ? 0.08 : 0.05,
                    ),
                  },
                }}
              >
                <Box
                  sx={{
                    display: "grid",
                    placeItems: "center",
                    width: 40,
                    height: 40,
                    flexShrink: 0,
                    borderRadius: 1.25,
                    backgroundColor: alpha(
                      theme.palette.primary.main,
                      theme.palette.mode === "dark" ? 0.14 : 0.09,
                    ),
                  }}
                >
                  <Hourglass
                    size={34}
                    outline={theme.palette.primary.main}
                    sand={theme.palette.text.primary}
                    title={null}
                  />
                </Box>
              </Stack>

              <Box
                sx={{
                  flex: "1 1 12rem",
                  minWidth: 0,
                  maxWidth: "100%",
                  display: isCollapsed && !isMobile ? "none" : "block",
                  // The SearchBar's own width is viewport-based
                  // (`clamp(...)`). Inside the rail it must fill the
                  // remaining row width instead, otherwise it clips on
                  // narrow rails.
                  "& > .MuiButton-root": {
                    width: "100%",
                    maxWidth: "100%",
                    minWidth: 0,
                    px: 1.25,
                    boxSizing: "border-box",
                  },
                }}
              >
                <SearchBar />
              </Box>
            </Box>

            {isCollapsed ? (
              // Collapsed rail: just the search shortcut so Ctrl+K
              // stays reachable even when the top panel is hidden. The
              // expand toggle lives in the top bar (`<LeftPanelToggle />`)
              // and in the edge handle below.
              <Stack spacing={0.5} sx={{ pt: 0.5, alignItems: "center" }}>
                <Tooltip title="Search (Ctrl+K)">
                  <IconButton
                    onClick={() =>
                      useSearchNotesStore.getState().setIsDialogOpen(true)
                    }
                    sx={panelIconButtonSx}
                  >
                    <SearchIcon sx={panelIconSvgSx} />
                  </IconButton>
                </Tooltip>
              </Stack>
            ) : null}

            {/* Keep the panel content mounted while the rail is collapsed.
              Unmounting it here made expanding rebuild the whole subtree
              (directory hierarchy, table of contents, attachments…) in the
              same frame as the shell's grid transition, which blocked the
              main thread for hundreds of ms on the note page. `display:
              none` keeps the React tree alive without taking up space. */}
            <Box
              sx={{
                // On mobile keep the content mounted while closed so the
                // drawer can animate in / out instead of popping.
                display: isMobile || !isCollapsed ? "flex" : "none",
                flexDirection: "column",
                flex: 1,
                overflowY: "auto",
                overflowX: "hidden",
                minHeight: 0,
                pb: M2,
                scrollbarWidth: "thin",
                scrollbarColor: `transparent transparent`,
                "&:hover": {
                  scrollbarColor: `${theme.elevate(
                    theme.palette.background.paper,
                    4,
                  )} transparent`,
                },
                transition: theme.transitions.create(),
              }}
            >
              {children}
            </Box>

            {/* Fixed footer: page / editor actions (save, share, ...)
              and the user profile used to float in the desktop top
              chip. They live below the scrolling content so they stay
              pinned to the bottom of the rail / viewport. Mobile keeps
              its own bottom bar (avatar + actions), so the dock is
              desktop-only to avoid a second profile in the drawer. */}
            {!isMobile && <RailBottomDock />}
          </Box>
        </TranslucentPaper>

        {/* Vertically centred handle on the rail's right border. Only
          mounted when a panel is actually present so it does not
          float over the canvas on routes without a left panel. On
          mobile the drawer is closed by tapping the scrim, so the
          edge handle is redundant. */}
        {!isMobile && children != null && (
          <PanelEdgeHandle
            side="left"
            open={leftPanelOpen}
            onClick={handleToggle}
            collapseTitle="Collapse left panel"
            expandTitle="Expand left panel"
            centerInViewport
          />
        )}
      </Box>
    </>
  );
};
