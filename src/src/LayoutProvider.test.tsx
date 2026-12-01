// Regression tests for the breakpoint-driven panel defaults.
//
// The previous page's `useLeftPanel` / `useRightPanel` mount-default opens
// the rails whenever their content changes. Navigating note A -> note B
// keeps the note page mounted and only swaps the panel contents, so the
// breakpoint effects in `usePanelSize` must re-run and re-close the rails
// on a viewport narrower than their `openLeft` / `openRight` breakpoint.

// @vitest-environment jsdom

import "./test/setup";

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// Controllable media-query result. `up:*` queries are the panel
// breakpoints; `down:*` is the mobile drawer query (never matched here).
const media = vi.hoisted(() => ({ wide: false }));

vi.mock("@mui/material", () => ({
  useTheme: () => ({
    breakpoints: {
      down: (key: string) => `down:${key}`,
      up: (key: string) => `up:${key}`,
    },
  }),
  useMediaQuery: (query: string) =>
    query.startsWith("up:") ? media.wide : false,
}));

import {
  LayoutProvider,
  useLayout,
  useLeftPanel,
  usePanelSize,
  useRightPanel,
} from "./LayoutProvider";

const Harness: React.FC<{ noteId: string }> = ({ noteId }) => {
  useLeftPanel(<div>left {noteId}</div>, [noteId]);
  useRightPanel(<div>right {noteId}</div>, [noteId]);
  usePanelSize({ openLeft: "lg", openRight: "xl" });
  const { leftPanelOpen, rightPanelOpen } = useLayout();
  return (
    <div data-testid="state">{`${leftPanelOpen}:${rightPanelOpen}`}</div>
  );
};

const renderHarness = (noteId: string) =>
  render(
    <LayoutProvider>
      <Harness noteId={noteId} />
    </LayoutProvider>,
  );

describe("usePanelSize breakpoint defaults", () => {
  it("keeps both rails closed when navigation swaps panel content below the breakpoints", () => {
    media.wide = false;
    const { rerender } = renderHarness("a");

    // Initial mount already applies the breakpoint defaults.
    expect(screen.getByTestId("state")).toHaveTextContent("false:false");

    // Simulate note A -> note B: same page, new panel `deps`.
    rerender(
      <LayoutProvider>
        <Harness noteId="b" />
      </LayoutProvider>,
    );

    expect(screen.getByTestId("state")).toHaveTextContent("false:false");
  });

  it("opens both rails above the breakpoints after navigation", () => {
    media.wide = true;
    const { rerender } = renderHarness("a");

    expect(screen.getByTestId("state")).toHaveTextContent("true:true");

    rerender(
      <LayoutProvider>
        <Harness noteId="b" />
      </LayoutProvider>,
    );

    expect(screen.getByTestId("state")).toHaveTextContent("true:true");
  });
});
