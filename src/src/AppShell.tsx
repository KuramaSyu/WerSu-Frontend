import { Box } from "@mui/material";
import { Outlet, useLocation } from "react-router-dom";
import {
  COLLAPSED_PANEL_SIZE,
  MAIN_PANEL_ELEVATION,
  M2,
  M3,
  MOBILE_BOTTOM_BAR_CLEARANCE,
  TOP_BAR_HEIGHT,
} from "./statics";
import { useLayout } from "./LayoutProvider";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LoadingPage } from "./pages/LoadingPage/Main";
import { LeftRail } from "./components/Rail/LeftRail";
import { RightRail } from "./components/Rail/RightRail";
import { TopBar } from "./components/TopBar/TopBar";
import { useBreakpoint } from "./hooks/useBreakpoint";
import { useIsNotePage } from "./hooks/useIsNotePage";
import {
  useTopPanelHoverShow,
  useTopPanelScrollVisibility,
} from "./components/Rail/useTopPanelScrollVisibility";
import { useThemeStore } from "./zustand/useThemeStore";
import { useScrollElementStore } from "./zustand/outlineStore";
import { FeatureFlagName, useFeatureStore } from "./zustand/FeatureStore";
import AppBackground from "./components/AppBackground";
import { GlobalShortcuts } from "./components/GlobalShortcuts";
import { TranslucentPaper } from "./components/TranslucentPaper";
import { NotificationsDialog } from "./components/TopBar/NotificationsDialog";
import { ServiceFailureDialogHost } from "./components/TopBar/ServiceFailureDialogHost";
import { useHasBackgroundImage } from "./hooks/useHasBackgroundImage";
import { buildDotGridBackground } from "./utils/dotGridBackground";
import { RouteFallback } from "./pages/RouteFallback";
import { useAppearanceSettings } from "./zustand/useAppearanceSettings";

export const AppShell: React.FC = () => {
  const {
    leftPanel,
    rightPanel,
    leftPanelOpen,
    rightPanelOpen,
    leftPanelSize,
    rightPanelSize,
    showTopPanel,
    setShowTopPanel,
  } = useLayout();
  const [showSplashScreen, setShowSplashScreen] = useState(false);
  const [exitPercentage, setExitPercentage] = useState(
    Math.round(Math.random() * 100),
  );
  const { theme } = useThemeStore();
  const flatLayout = useFeatureStore(
    (state) => state.flags[FeatureFlagName.FlatLayout],
  );
  const { isMobile } = useBreakpoint();
  const hasBackgroundImage = useHasBackgroundImage();
  const dotGridEnabled = useAppearanceSettings((s) => s.dotGridEnabled);
  const dotGridAlgorithm = useAppearanceSettings((s) => s.dotGridAlgorithm);
  const dotGridSpacing = useAppearanceSettings((s) => s.dotGridSpacing);
  const dotGridMinOpacity = useAppearanceSettings(
    (s) => s.dotGridMinOpacity,
  );
  const dotGridMaxOpacity = useAppearanceSettings(
    (s) => s.dotGridMaxOpacity,
  );
  const dotGridLightAngle = useAppearanceSettings(
    (s) => s.dotGridLightAngle,
  );
  const dotGridRelief = useAppearanceSettings((s) => s.dotGridRelief);
  const dotGridDotRadius = useAppearanceSettings(
    (s) => s.dotGridDotRadius,
  );
  const dotGridFormStrength = useAppearanceSettings(
    (s) => s.dotGridFormStrength,
  );
  const dotGridUniformIllumination = useAppearanceSettings(
    (s) => s.dotGridUniformIllumination,
  );
  const dotGridUniformOpacity = useAppearanceSettings(
    (s) => s.dotGridUniformOpacity,
  );
  // Generated only when it can actually be seen: no theme image and the
  // user hasn't switched the texture off. The tile itself is an SVG whose
  // dots are lit by a configurable procedural height field.
  const dotGrid = useMemo(
    () =>
      dotGridEnabled && !hasBackgroundImage
        ? buildDotGridBackground({
            color: theme.palette.text.primary,
            algorithm: dotGridAlgorithm,
            spacing: dotGridSpacing,
            minOpacity: dotGridMinOpacity,
            maxOpacity: dotGridMaxOpacity,
            lightAngle: dotGridLightAngle,
            relief: dotGridRelief,
            dotRadius: dotGridDotRadius,
            formStrength: dotGridFormStrength,
            uniformIllumination: dotGridUniformIllumination,
            uniformOpacity: dotGridUniformOpacity,
          })
        : null,
    [
      dotGridEnabled,
      hasBackgroundImage,
      theme.palette.text.primary,
      dotGridAlgorithm,
      dotGridSpacing,
      dotGridMinOpacity,
      dotGridMaxOpacity,
      dotGridLightAngle,
      dotGridRelief,
      dotGridDotRadius,
      dotGridFormStrength,
      dotGridUniformIllumination,
      dotGridUniformOpacity,
    ],
  );
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(
    null,
  );
  const isNotesPage = useIsNotePage();
  const { pathname } = useLocation();
  // The desktop top bar (and the floating chip that replaced it) is
  // gone: desktop chrome now lives in the left rail's bottom dock
  // (`RailBottomDock`), so no top height is ever reserved. The
  // scroll/hover state (`showTopPanel`) is still driven below for the
  // mobile bottom bar. Flip this back to re-enable the old desktop bar
  // without touching that logic.
  const showTopBar = false;
  // The login page paints its own full-bleed background, so the
  // shell's main-content padding has to go for that route only.
  const isLoginPage = pathname === "/login";

  // Mirror the scroll container into a shared store so deep-link
  // handlers and the outline panel can read it without prop-drilling.
  useEffect(() => {
    useScrollElementStore.getState().setElement(scrollElement);
    return () => useScrollElementStore.getState().setElement(null);
  }, [scrollElement]);

  // Hide-on-scroll for the mobile bottom bar, sourced from the main
  // contents box. Enabled on every route because the mobile bar is the
  // only chrome that still hides on scroll.
  useTopPanelScrollVisibility(scrollElement, setShowTopPanel, true);

  // Re-reveal the hidden mobile bottom bar when the cursor enters the
  // top strip. Desktop has no hiding chrome anymore, so this is a no-op
  // there.
  useTopPanelHoverShow(setShowTopPanel, true);

  // A fresh route should never start with the chrome scrolled away.
  useEffect(() => {
    setShowTopPanel(true);
  }, [pathname, setShowTopPanel]);

  // splash screen starts from a random direction because i like it
  const oneOrZero = Math.round(exitPercentage / 100) * 100;

  // TEMP: force the splash on every load (and hold it longer) so the
  // animation can be inspected. Flip this back to `false` to restore the
  // normal "once per 20 minutes" behaviour.
  const FORCE_SPLASH_SCREEN = false;

  useEffect(() => {
    const lastShown = sessionStorage.getItem("splashScreenShown");
    const now = Date.now();
    const due = !lastShown || now - parseInt(lastShown) > 20 * 60 * 1000;

    if (FORCE_SPLASH_SCREEN || due) {
      sessionStorage.setItem("splashScreenShown", now.toString());
      setShowSplashScreen(true);
    }

    const timer = setTimeout(
      () => {
        setShowSplashScreen(false);
      },
      FORCE_SPLASH_SCREEN ? 3500 : 1200,
    );

    return () => clearTimeout(timer);
  }, []);

  // A panel whose content is `null` is not mounted at all -> its grid
  // track collapses to 0px so it never takes space. A mounted panel
  // either renders at its full width or at the icon-only collapsed
  // width (so the collapse toggle stays reachable).
  const leftColumnWidth =
    isMobile || leftPanel === null
      ? "0px"
      : leftPanelOpen
        ? leftPanelSize
        : COLLAPSED_PANEL_SIZE;
  const rightColumnWidth =
    isMobile || rightPanel === null
      ? "0px"
      : rightPanelOpen
        ? rightPanelSize
        : COLLAPSED_PANEL_SIZE;

  return (
    <>
      <Box
        sx={{
          width: "100vw",
          height: "100vh",
          // Flex column so the grid below can use flex:1 and
          // consume the remaining vertical space after its top
          // margin. Without this, the grid's height would overflow the viewport
          // whenever the top panel is visible, causing an unwanted
          // Y-axis scroll on the body.
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <AppBackground />
        <AnimatePresence initial={false}>
          {showSplashScreen && (
            <motion.div
              initial={false}
              animate={{ clipPath: "circle(100% at 50% 50%)" }}
              exit={{
                clipPath: oneOrZero
                  ? `circle(0% at 100% ${exitPercentage}%)`
                  : `circle(0% at ${exitPercentage}% 100%)`,
                opacity: 0.2,
              }}
              transition={{
                duration: 1,
                ease: [0.4, 0, 0.2, 1],
              }}
              style={{
                position: "fixed",
                zIndex: 9999,
                top: 0,
                left: 0,
                width: "100vw",
                height: "100vh",
              }}
            >
              <LoadingPage></LoadingPage>
            </motion.div>
          )}
        </AnimatePresence>
        <TopBar />

        <Box
          sx={{
            display: "grid",
            // Two-column layout: left rail | main+right wrapper
            gridTemplateColumns: `${leftColumnWidth} minmax(0, 1fr)`,
            // Constrain the single implicit row to the grid's own height.
            // Without an explicit `minmax(0, 1fr)` row the `auto` track
            // sizes to its content, so a tall side panel grows the row
            // past the viewport and its inner `overflow: auto` never
            // engages (the shell just clips it). Pinning the row to the
            // available height lets the rails scroll internally.
            gridTemplateRows: "minmax(0, 1fr)",
            // Exposed to the rail edge handles so they can centre on the
            // viewport (50vh) rather than on the grid's own box, which is
            // pushed down by the top bar.
            "--panel-top-offset":
              isMobile || !showTopPanel || !showTopBar
                ? "0px"
                : TOP_BAR_HEIGHT,
          transition: theme.transitions.create(
            ["grid-template-columns", "margin-top"],
            {
              duration: theme.transitions.duration.standard,
              easing: theme.transitions.easing.easeInOut,
            },
          ),
            marginTop:
              isMobile || !showTopBar
                ? 0
                : showTopPanel
                  ? TOP_BAR_HEIGHT
                  : 0,
            // flex: 1 to fill whatever the remaining vertical space is
            // e.g. with or without topbar
            flex: 1,
            minHeight: 0,
          }}
        >
          <LeftRail>{leftPanel}</LeftRail>

          {/* Main + right rail wrapper */}
          <TranslucentPaper
            elevation={MAIN_PANEL_ELEVATION}
            aria-label="Main content translucent wrapper"
            // Flat layout: paint the main outlet + right rail with the
            // base background instead of the paper tone. TranslucentPaper
            // still applies the background-image alpha to whichever base
            // is passed, so the flat surface stays translucent over an
            // active background.
            backgroundColor={
              flatLayout ? theme.palette.background.default : undefined
            }
            square
            sx={{
              // Explicit column placement: on mobile both rails are
              // fixed (out of flow), so without this the wrapper would
              // auto-place into the collapsed `0px` first column.
              gridColumn: "2",
              // Flex (not grid) so the right rail can animate its own
              // `width` -- a plain width transition is more reliable
              // than a nested `grid-template-columns` one.
              display: "flex",
              overflow: "hidden",
              minWidth: 0,
              minHeight: 0,
              // Must stay a z-index:0 stacking context so the main
              // surface paints above `AppBackground` (which is also
              // z-index:0 but earlier in tree order). The mobile right
              // drawer portals out to the body precisely so this
              // context can stay intact.
              zIndex: 0,
              // Themes without a background image would otherwise leave
              // the surface as one flat slab. The procedurally lit dot
              // grid gives it a little texture without competing with
              // the content. It is painted on this wrapper (rather than
              // the scrolling outlet) so it also sits behind the right
              // rail, which stays transparent over the wrapper. It stays
              // off whenever an image is painted underneath or the user
              // disabled it in Appearance.
              backgroundImage: dotGrid?.image,
              backgroundSize: dotGrid?.size,
            }}
          >
            <Box
              aria-label="Main content"
              ref={setScrollElement}
              sx={{
                flex: 1,
                overflowY: "auto",
                // Note pages opt out of horizontal scrolling entirely.
                // Card/editor paddings can make the note surface a few
                // pixels wider than the outlet; without this the scroll
                // container turns that into a tiny X scrollbar. Clip it
                // instead of letting the page pan sideways.
                overflowX: isNotesPage ? "hidden" : undefined,
                display: "flex",
                flexDirection: "column",
                scrollbarWidth: "none",
                // Horizontal padding is dropped on mobile note pages so
                // the editor card can span the full viewport width.
                pt: isLoginPage ? 0 : M2,
                pl: isLoginPage || (isMobile && isNotesPage) ? 0 : M3,
                // The right rail owns the gutter between itself and the
                // outlet: its `UpperPanel` adds `pl: M3` to the scroll box
                // (which also gives a first card's edge handle room to
                // straddle the border without clipping). The outlet has
                // no right padding of its own, so it is not doubled when
                // a rail is present and does not leave a stray gutter on
                // routes without a right rail (login / home).
                pr: 0,
                // pt: isMobile ? M2 : showTopPanel ? M2 : 0,
                paddingBottom: isLoginPage
                  ? 0
                  : isMobile
                    ? `calc(env(safe-area-inset-bottom, 0px) + ${MOBILE_BOTTOM_BAR_CLEARANCE})`
                    : M2,
                // While the mobile bottom bar overlays the viewport, keep
                // scroll-into-view (caret reveal, focused inputs) above it.
                // Without this the editor's caret lands behind the bar when
                // typing near the bottom of a long note.
                scrollPaddingBottom:
                  isMobile && showTopPanel
                    ? `calc(env(safe-area-inset-bottom, 0px) + ${MOBILE_BOTTOM_BAR_CLEARANCE})`
                    : undefined,
                transition: theme.transitions.create("padding-top", {
                  duration: theme.transitions.duration.standard,
                  easing: theme.transitions.easing.easeInOut,
                }),
                minWidth: 0,
                minHeight: 0,
              }}
            >
              {/* Route chunks are lazy (see App.tsx); the shell, rails
                  and top bar stay mounted while one loads. */}
              <Suspense fallback={<RouteFallback />}>
                <Outlet />
              </Suspense>
              {/* previously a strack with outlet and bottom padding
              which looked nasty in the loginscreen */}
            </Box>

            <RightRail width={rightColumnWidth}>{rightPanel}</RightRail>
          </TranslucentPaper>
        </Box>
      </Box>

      {/* Notifications moved off the top bar / mobile bottom bar and
          into the user menu; this always-mounted dialog owns the
          panel so it survives the menu closing. Likewise the
          backend-reachability modal is now a single shell-level
          mount rather than per-bar. */}
      <NotificationsDialog />
      <ServiceFailureDialogHost />
      <GlobalShortcuts />
    </>
  );
};
