// @vitest-environment jsdom

import "../test/setup";

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePageHoldShortcuts } from "./usePageHoldShortcuts";
import { useShortcutOptInStore } from "../zustand/useShortcutOptInStore";
import { FeatureFlagName, useFeatureStore } from "../zustand/FeatureStore";

const optIn = (...ids: string[]) => {
  act(() => {
    useFeatureStore
      .getState()
      .setFlag(FeatureFlagName.LongPressShortcuts, true);
    for (const id of ids) {
      useShortcutOptInStore.getState().setShortcutOptedIn(id, true);
    }
  });
};

describe("usePageHoldShortcuts", () => {
  beforeEach(() => {
    useFeatureStore
      .getState()
      .setFlag(FeatureFlagName.LongPressShortcuts, false);
    useShortcutOptInStore.getState().reset();
  });

  it("only keeps Escape active by default and opts into the rest", () => {
    const { result } = renderHook(() => usePageHoldShortcuts("global", {}));

    expect(result.current.map((action) => action.label)).toEqual([
      "Navigate back",
    ]);
    expect(result.current.map((action) => action.key)).toEqual(["Escape"]);

    // Selecting ids without the master feature flag stays inactive.
    act(() => {
      useShortcutOptInStore
        .getState()
        .setShortcutOptedIn("global.search", true);
    });
    const { result: gated } = renderHook(() =>
      usePageHoldShortcuts("global", {}),
    );
    expect(gated.current.map((action) => action.label)).toEqual([
      "Navigate back",
    ]);

    optIn();
    const { result: opted } = renderHook(() =>
      usePageHoldShortcuts("global", {}),
    );
    expect(opted.current.map((action) => action.label)).toEqual([
      "Search",
      "Go home",
      "Toggle left panel",
      "Toggle right panel",
      "Navigate back",
    ]);

    act(() => {
      useShortcutOptInStore
        .getState()
        .setShortcutOptedIn("global.toggleLeftRail", false);
      useShortcutOptInStore
        .getState()
        .setShortcutOptedIn("global.toggleRightRail", false);
    });
    const { result: trimmed } = renderHook(() =>
      usePageHoldShortcuts("global", {}),
    );
    expect(trimmed.current.map((action) => action.label)).toEqual([
      "Search",
      "Go home",
      "Navigate back",
    ]);
  });

  it("resolves opted-in home actions in catalogue order", () => {
    optIn("home.newDirectory", "home.newNote");
    const { result } = renderHook(() => usePageHoldShortcuts("home", {}));

    expect(result.current.map((action) => action.label)).toEqual([
      "New book",
      "New note",
    ]);
    expect(result.current.map((action) => action.key)).toEqual(["b", "n"]);
  });

  it("includes the directory-only edit action once opted in", () => {
    optIn("directory.newDirectory", "directory.newNote", "directory.edit");
    const { result } = renderHook(() =>
      usePageHoldShortcuts("directory", {}),
    );

    expect(result.current.map((action) => action.label)).toEqual([
      "New chapter",
      "New note",
      "Edit this book or chapter",
    ]);
  });

  it("lets Escape arm from text fields while letters stay blocked", () => {
    optIn("global.search", "global.home");
    const { result } = renderHook(() =>
      usePageHoldShortcuts("global", {}),
    );

    const escape = result.current.find((action) => action.key === "Escape");
    const letters = result.current.filter((action) => action.key !== "Escape");
    expect(escape?.allowInTextFields).toBe(true);
    expect(letters.length).toBeGreaterThan(0);
    expect(letters.every((action) => !action.allowInTextFields)).toBe(true);
  });

  it("invokes the matching handler when an action fires", () => {
    optIn("directory.edit");
    const onEdit = vi.fn();
    const { result } = renderHook(() =>
      usePageHoldShortcuts("directory", { "directory.edit": onEdit }),
    );

    act(() => {
      result.current
        .find((action) => action.key === "e")
        ?.onTrigger();
    });

    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("returns an empty list for an unknown page", () => {
    const { result } = renderHook(() =>
      usePageHoldShortcuts("nope", {}),
    );

    expect(result.current).toEqual([]);
  });
});
