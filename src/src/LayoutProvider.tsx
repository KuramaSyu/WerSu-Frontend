import {
  createContext,
  type DependencyList,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useState,
} from "react";
import { useMediaQuery, useTheme } from "@mui/material";

type LayoutContextType = {
  leftPanel: ReactNode | null;
  rightPanel: ReactNode | null;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  // `true` after the user has interacted with the panel toggle.
  // While set, `usePanelSize`'s resize-driven auto-open/close is
  // suppressed so the user's choice persists across breakpoints; the
  // user can still freely toggle the panel themselves. `useLeftPanel`
  // / `useRightPanel` clear the override when the panel content
  // changes (e.g. route navigation).
  leftPanelUserOverride: boolean;
  rightPanelUserOverride: boolean;
  leftPanelSize: string;
  rightPanelSize: string;
  setLeftPanel: (panel: ReactNode | null) => void;
  setRightPanel: (panel: ReactNode | null) => void;
  setLeftPanelOpen: (open: boolean) => void;
  setRightPanelOpen: (open: boolean) => void;
  setLeftPanelUserOverride: (override: boolean) => void;
  setRightPanelUserOverride: (override: boolean) => void;
  setLeftPanelSize: (size: string) => void;
  setRightPanelSize: (size: string) => void;
  // `true` while the top panel (WerSu wordmark + search bar) is
  // visible. The AppShell owns this state and flips it via the
  // scroll watchdog; the rails read it to slide their content up
  // (margin-top transition) when the top panel hides.
  showTopPanel: boolean;
  setShowTopPanel: (show: boolean) => void;
  clearPanels: () => void;
};

// Default open width of the left/right side panels when nothing else
// has been configured. Used as the initial LayoutProvider state —
// `usePanelSize` does not reset to this on unmount on purpose, see
// that hook for the reason.
export const DEFAULT_PANEL_SIZE = "280px";

const LayoutContext = createContext<LayoutContextType | null>(null);

export interface AppLayoutProps {
  children: ReactNode;
  // App-wide defaults for the open width of each side panel. Accept any
  // CSS length value, e.g. "280px", "10vw", "clamp(20rem, 25vw, 30rem)".
  // Components can still override these locally via `usePanelSize`.
  defaultLeftPanelSize?: string;
  defaultRightPanelSize?: string;
}

export const LayoutProvider: React.FC<AppLayoutProps> = ({
  children,
  defaultLeftPanelSize = DEFAULT_PANEL_SIZE,
  defaultRightPanelSize = DEFAULT_PANEL_SIZE,
}) => {
  const theme = useTheme();
  // On mobile the left rail is an overlay drawer; start it closed so it
  // never flashes open on the first paint before `useLeftPanel` runs.
  // `noSsr: true` gives the real value on the first client render.
  const isMobile = useMediaQuery(theme.breakpoints.down("md"), {
    noSsr: true,
  });

  const [leftPanel, setLeftPanel] = useState<ReactNode | null>(null);
  const [rightPanel, setRightPanel] = useState<ReactNode | null>(null);

  // often in use for navigation and actions
  const [leftPanelOpen, setLeftPanelOpen] = useState(!isMobile);

  // usually not in use
  const [rightPanelOpen, setRightPanelOpen] = useState(false);

  // Tracks whether the user has explicitly toggled the panel since the
  // last content change. See `LayoutContextType.leftPanelUserOverride`.
  const [leftPanelUserOverride, setLeftPanelUserOverride] = useState(false);
  const [rightPanelUserOverride, setRightPanelUserOverride] = useState(false);
  const [showTopPanel, setShowTopPanel] = useState(true);
  const [leftPanelSize, setLeftPanelSize] = useState(defaultLeftPanelSize);
  const [rightPanelSize, setRightPanelSize] = useState(defaultRightPanelSize);

  const clearPanels = () => {
    setLeftPanel(null);
    setRightPanel(null);
  };

  return (
    <LayoutContext.Provider
      value={{
        leftPanel,
        rightPanel,
        leftPanelOpen,
        rightPanelOpen,
        leftPanelUserOverride,
        rightPanelUserOverride,
        leftPanelSize,
        rightPanelSize,
        setLeftPanel,
        setRightPanel,
        clearPanels,
        setLeftPanelOpen,
        setRightPanelOpen,
        setLeftPanelUserOverride,
        setRightPanelUserOverride,
        setLeftPanelSize,
        setRightPanelSize,
        showTopPanel,
        setShowTopPanel,
      }}
    >
      {children}
    </LayoutContext.Provider>
  );
};

export function useLayout(): LayoutContextType {
  const context = useContext(LayoutContext);
  if (!context) {
    throw new Error("useLayout must be used within an AppLayout");
  }
  return context;
}

// Mount `panel` into the left side-panel on mount; clear it on unmount.
//
// Mount-only on purpose: the earlier `[panel]` dep forced callers to memoize
// the JSX they passed in (otherwise the effect would fire on every render
// and re-render the provider, creating an infinite loop). Route navigation
// in this app already remounts the routed page component, so a mount/unmount
// model swaps panels correctly without leaking that requirement to every
// caller.
//
// A new panel (mount or `deps` change) is treated as a fresh content
// surface: the user override is cleared and the panel opens by default.
// `usePanelSize({ openLeft })` may then auto-close below its breakpoint
// if the user has not toggled the panel since.
export function useLeftPanel(
  panel: ReactNode | null,
  deps: DependencyList = [],
): void {
  const {
    setLeftPanel,
    setLeftPanelOpen,
    setLeftPanelUserOverride,
    leftPanelOpen,
    leftPanelUserOverride,
  } = useLayout();
  const theme = useTheme();
  // `noSsr: true` so the value is already correct on the first client
  // render; the default SSR-safe `false` would otherwise let the mount
  // effect below open the panel on mobile before the query resolves.
  const isMobile = useMediaQuery(theme.breakpoints.down("md"), {
    noSsr: true,
  });

  // Mount / content change: register the panel and open it by default.
  //
  // Layout effect (rather than passive): `usePanelSize`'s breakpoint
  // effects below run in the same pre-paint batch, so the panel never
  // paints open for a frame on a page that auto-closes it at this
  // viewport width.
  useLayoutEffect(() => {
    setLeftPanel(panel);
    setLeftPanelUserOverride(false);
    setLeftPanelOpen(panel !== null);
    // return () => {
    //   setLeftPanel(null);
    // };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // Mobile: the left rail is an overlay drawer, so close it whenever the
  // viewport is mobile and the user has not explicitly opened it. This
  // also re-runs after route changes reset the user override, which is
  // what keeps the panel hidden when navigating back to a page like Home.
  useLayoutEffect(() => {
    if (!isMobile || leftPanelUserOverride || !leftPanelOpen) {
      return;
    }
    setLeftPanelOpen(false);
  }, [
    isMobile,
    leftPanelOpen,
    leftPanelUserOverride,
    setLeftPanelOpen,
  ]);
}

// Mount `panel` into the right side-panel on mount; clear it on unmount.
// See `useLeftPanel` for the rationale behind the mount-only contract.
//
// `deps` works the same way as in `useLeftPanel`: pass an optional array
// to re-set the panel when one of those values changes.
//
// A new panel is treated as a fresh content surface: the user override
// is cleared and the panel opens by default. `usePanelSize({ openRight })`
// may then auto-close below its breakpoint if the user has not toggled
// the panel since.
export function useRightPanel(
  panel: ReactNode | null,
  deps: DependencyList = [],
): void {
  const {
    setRightPanel,
    setRightPanelOpen,
    setRightPanelUserOverride,
    rightPanelOpen,
    rightPanelUserOverride,
  } = useLayout();
  const theme = useTheme();
  // Mirror `useLeftPanel`; see the `noSsr` rationale there.
  const isMobile = useMediaQuery(theme.breakpoints.down("md"), {
    noSsr: true,
  });

  // Mount / content change: register the panel and open it by default.
  // Layout effect for the same pre-paint batching reason as
  // `useLeftPanel`.
  useLayoutEffect(() => {
    setRightPanel(panel);
    setRightPanelUserOverride(false);
    setRightPanelOpen(panel !== null);
    // return () => {
    //   setRightPanel(null);
    // };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // Mobile: keep the right drawer closed unless the user opened it.
  useLayoutEffect(() => {
    if (!isMobile || rightPanelUserOverride || !rightPanelOpen) {
      return;
    }
    setRightPanelOpen(false);
  }, [
    isMobile,
    rightPanelOpen,
    rightPanelUserOverride,
    setRightPanelOpen,
  ]);
}

// MUI-aligned breakpoint tokens that `usePanelSize` accepts for its
// `openLeft` / `openRight` options. The same set is used by
// `useBreakpoint` for `isTablet` / `isDesktop` / `isXL`.
export type PanelOpenBreakpoint = "xs" | "sm" | "md" | "lg" | "xl";

export interface PanelSizeOptions {
  // Any CSS length value, e.g. "280px", "10vw", "clamp(20rem, 25vw, 30rem)".
  // Omitted sides keep their current size.
  left?: string;
  right?: string;
  // Minimum viewport breakpoint at which the panel auto-opens. Below the
  // breakpoint the panel is collapsed so the canvas stays wide on small
  // screens; the user can still toggle the panel via the TopBar. When
  // unset, the panel uses its existing open-on-mount behaviour (left
  // defaults open, right defaults closed).
  openLeft?: PanelOpenBreakpoint;
  openRight?: PanelOpenBreakpoint;
}

// Sets the open width of one or both side panels. Accepts any CSS
// length value (e.g. `"320px"`, `"10vw"`, `clamp(...)`). Runs in a
// layout effect so the first paint after navigation already reflects
// the new size; leaves the size alone on unmount so the AppShell's
// `grid-template-columns` transition animates straight from the old
// page's size to the new page's size instead of through
// `DEFAULT_PANEL_SIZE`.
//
// `openLeft` / `openRight` to show the panel when >= breakpoint and hide otherwise
export function usePanelSize(sizes: PanelSizeOptions): void {
  const {
    leftPanel,
    rightPanel,
    leftPanelSize,
    rightPanelSize,
    setLeftPanelSize,
    setRightPanelSize,
    setLeftPanelOpen,
    setRightPanelOpen,
    leftPanelUserOverride,
    rightPanelUserOverride,
  } = useLayout();
  const theme = useTheme();

  const { left, right, openLeft, openRight } = sizes;

  // `xs` means "open regardless of viewport" — query against a
  // degenerate min-width so `useMediaQuery` always returns `true`.
  // `undefined` means the side isn't being auto-driven — also use the
  // degenerate query so the hook order stays stable regardless of
  // which options the caller provides.
  const queryLeft =
    openLeft === "xs" || openLeft === undefined
      ? "(min-width: 0px)"
      : theme.breakpoints.up(openLeft);
  const queryRight =
    openRight === "xs" || openRight === undefined
      ? "(min-width: 0px)"
      : theme.breakpoints.up(openRight);
  const leftMatches = useMediaQuery(queryLeft);
  const rightMatches = useMediaQuery(queryRight);

  useLayoutEffect(() => {
    if (left !== undefined && left !== leftPanelSize) {
      setLeftPanelSize(left);
    }
    if (right !== undefined && right !== rightPanelSize) {
      setRightPanelSize(right);
    }
  }, [left, right]);

  // Drive the open state from the reactive media-query result. Runs as a
  // layout effect so it lands in the same pre-paint batch as
  // `useLeftPanel`/`useRightPanel`'s mount-default writes. Skips writes
  // when the user has set an override; the override is cleared by
  // `useLeftPanel`/`useRightPanel` each time the panel content changes, so
  // the auto-default resumes.
  //
  // `leftPanel` / `rightPanel` are dependencies on purpose: a deps change
  // on the panel hooks (e.g. navigating from note A to note B, which keeps
  // the note page mounted and only swaps the panel content) re-opens the
  // rails. Without re-reading the breakpoint here the previous page's
  // open-on-mount write would stick, leaving both rails open on a viewport
  // narrower than their breakpoint.
  useLayoutEffect(() => {
    if (openLeft !== undefined && !leftPanelUserOverride) {
      setLeftPanelOpen(leftMatches);
    }
  }, [openLeft, leftPanelUserOverride, leftMatches, leftPanel]);

  useLayoutEffect(() => {
    if (openRight !== undefined && !rightPanelUserOverride) {
      setRightPanelOpen(rightMatches);
    }
  }, [openRight, rightPanelUserOverride, rightMatches, rightPanel]);
}
