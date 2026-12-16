import { useEffect, useRef, useState, type ReactNode } from "react";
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

/** Height of the top / bottom fade + blur strip on the scrolling content. */
const RAIL_SCROLL_EDGE_FADE = "1rem";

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
 * The rail background is `background.paper` at `RAIL_ELEVATION`; the
 * rail's `Paper` content (e.g. `UpperPanel`) is responsible for its own
 * surface and elevation.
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

  // Track whether the scrolling content extends past either edge so the
  // edge-blur overlays only appear where content is actually clipped.
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollEdges, setScrollEdges] = useState({
    top: false,
    bottom: false,
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    // The rail's panels often own their own scroll container (e.g.
    // `UpperPanel` is height:100% with an inner overflow box), so the
    // outer box may not be the element that actually scrolls. Track every
    // scrollable element in the subtree and show an edge blur for each
    // direction that is scrolled away from.
    let candidates: HTMLElement[] = [];
    const observed = new Set<Element>();

    const update = () => {
      let top = false;
      let bottom = false;
      for (const node of candidates) {
        const maxScroll = node.scrollHeight - node.clientHeight;
        if (maxScroll <= 1) continue;
        if (node.scrollTop > 1) top = true;
        if (node.scrollTop < maxScroll - 1) bottom = true;
        if (top && bottom) break;
      }
      setScrollEdges((prev) =>
        prev.top === top && prev.bottom === bottom ? prev : { top, bottom },
      );
    };

    const resizeObserver = new ResizeObserver(() => {
      collect();
      update();
    });

    const collect = () => {
      const nodes: HTMLElement[] = [
        el,
        ...Array.from(el.querySelectorAll<HTMLElement>("*")),
      ];
      const next: HTMLElement[] = [];
      for (const node of nodes) {
        const overflowY = getComputedStyle(node).overflowY;
        if (overflowY === "auto" || overflowY === "scroll") {
          next.push(node);
          if (!observed.has(node)) {
            observed.add(node);
            resizeObserver.observe(node);
          }
        }
      }
      candidates = next;
    };

    collect();
    update();
    resizeObserver.observe(el);

    // Capture catches scroll events from nested scroll containers, which
    // do not bubble.
    el.addEventListener("scroll", update, { capture: true, passive: true });

    const mutationObserver = new MutationObserver(() => {
      collect();
      update();
    });
    mutationObserver.observe(el, {
      childList: true,
      subtree: true,
    });

    return () => {
      el.removeEventListener("scroll", update, { capture: true });
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, []);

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

  // Fade the scroll content itself to transparent at the clipped edges so
  // the hard scroll cut disappears (the blurred strip alone blurs the
  // pixels but the clipping line still reads as a hard edge).
  const scrollMask =
    scrollEdges.top && scrollEdges.bottom
      ? `linear-gradient(to bottom, transparent 0, black ${RAIL_SCROLL_EDGE_FADE}, black calc(100% - ${RAIL_SCROLL_EDGE_FADE}), transparent 100%)`
      : scrollEdges.top
        ? `linear-gradient(to bottom, transparent 0, black ${RAIL_SCROLL_EDGE_FADE})`
        : scrollEdges.bottom
          ? `linear-gradient(to bottom, black 0, black calc(100% - ${RAIL_SCROLL_EDGE_FADE}), transparent 100%)`
          : undefined;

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
            backgroundColor: theme.palette.background.paper,
            overflow: "hidden",
            minWidth: 0,
            zIndex: 1,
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
                position: "relative",
                display: isMobile || !isCollapsed ? "flex" : "none",
                flexDirection: "column",
                flex: 1,
                minHeight: 0,
              }}
            >
              <Box
                ref={scrollRef}
                sx={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  overflowX: "hidden",
                  maskImage: scrollMask,
                  WebkitMaskImage: scrollMask,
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

              {/* Soft blur strips so content scrolling past the top / bottom
                of the rail fades out instead of cutting off hard. The mask
                must live on the same element as the backdrop-filter: an
                ancestor with a mask creates a backdrop root and would hide
                the blurred backdrop entirely. */}
              {(["top", "bottom"] as const).map((edge) => (
                <Box
                  key={edge}
                  aria-hidden
                  sx={{
                    pointerEvents: "none",
                    position: "absolute",
                    left: 0,
                    right: 0,
                    [edge]: 0,
                    height: RAIL_SCROLL_EDGE_FADE,
                    zIndex: 2,
                    backdropFilter: "blur(16px)",
                    WebkitBackdropFilter: "blur(16px)",
                    maskImage:
                      edge === "top"
                        ? "linear-gradient(to bottom, black 0%, transparent 100%)"
                        : "linear-gradient(to top, black 0%, transparent 100%)",
                    WebkitMaskImage:
                      edge === "top"
                        ? "linear-gradient(to bottom, black 0%, transparent 100%)"
                        : "linear-gradient(to top, black 0%, transparent 100%)",
                    opacity: scrollEdges[edge] ? 1 : 0,
                    transition: theme.transitions.create("opacity", {
                      duration: theme.transitions.duration.shortest,
                    }),
                  }}
                />
              ))}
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
