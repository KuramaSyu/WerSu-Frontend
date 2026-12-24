// @vitest-environment jsdom

import "../../../test/setup";

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Editor } from "@tiptap/core";
import { useActiveNoteStore } from "../../../zustand/editorStore";
import { useEditorSettings } from "../../../zustand/useEditorSettings";
import { useEditorModeShortcuts } from "./useEditorModeShortcuts";
import { useShortcutOptInStore } from "../../../zustand/useShortcutOptInStore";
import {
  FeatureFlagName,
  useFeatureStore,
} from "../../../zustand/FeatureStore";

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

const setModes = (viewMode: "source" | "rich", editMode: boolean) => {
  act(() => {
    useEditorSettings.setState({ viewMode, editMode });
  });
};

const availableLabels = (
  shortcuts: ReturnType<typeof useEditorModeShortcuts>["shortcuts"],
) => shortcuts.filter((s) => s.available).map((s) => s.label);

const activeLabels = (
  actions: ReturnType<typeof useEditorModeShortcuts>["actions"],
) => actions.map((action) => action.label);

describe("useEditorModeShortcuts", () => {
  const WIDTH_LABELS = ["Normal width", "Wide width", "Full width"];
  const OPT_IN_IDS = [
    "note.enterInsert",
    "note.openSource",
    "note.widthNormal",
    "note.widthWide",
    "note.widthFull",
  ];

  beforeEach(() => {
    useFeatureStore
      .getState()
      .setFlag(FeatureFlagName.LongPressShortcuts, false);
    useShortcutOptInStore.getState().reset();
  });

  it("leaves only Escape active by default", () => {
    setModes("rich", false);
    const { result } = renderHook(() => useEditorModeShortcuts());
    expect(activeLabels(result.current.actions)).toEqual([]);

    setModes("rich", true);
    const { result: insert } = renderHook(() => useEditorModeShortcuts());
    expect(activeLabels(insert.current.actions)).toEqual([
      "Leave insert mode",
    ]);

    setModes("source", true);
    const { result: source } = renderHook(() => useEditorModeShortcuts());
    expect(activeLabels(source.current.actions)).toEqual([
      "Leave source editor",
    ]);
  });

  it("offers S (open source) in rich/read, alongside I and the widths once opted in", () => {
    optIn(...OPT_IN_IDS);
    setModes("rich", false);
    const { result } = renderHook(() => useEditorModeShortcuts());

    expect(availableLabels(result.current.shortcuts)).toEqual([
      "Enter insert mode",
      "Open source editor",
      ...WIDTH_LABELS,
    ]);
  });

  it("offers S (open source) in rich/insert, alongside leaving insert once opted in", () => {
    optIn(...OPT_IN_IDS);
    setModes("rich", true);
    const { result } = renderHook(() => useEditorModeShortcuts());

    expect(availableLabels(result.current.shortcuts)).toEqual([
      "Leave insert mode",
      "Open source editor",
      ...WIDTH_LABELS,
    ]);
  });

  it("only offers leaving source and the widths in source/insert once opted in", () => {
    optIn(...OPT_IN_IDS);
    setModes("source", true);
    const { result } = renderHook(() => useEditorModeShortcuts());

    expect(availableLabels(result.current.shortcuts)).toEqual([
      "Leave source editor",
      ...WIDTH_LABELS,
    ]);
  });

  it("offers leaving source and entering insert in source/read once opted in", () => {
    optIn(...OPT_IN_IDS);
    setModes("source", false);
    const { result } = renderHook(() => useEditorModeShortcuts());

    expect(availableLabels(result.current.shortcuts)).toEqual([
      "Leave source editor",
      "Enter insert mode",
      ...WIDTH_LABELS,
    ]);
  });

  it("routes the F/W/N width shortcuts through setWidthMode", () => {
    optIn(...OPT_IN_IDS);
    setModes("rich", false);
    const setWidthMode = vi.fn();
    const { result } = renderHook(() =>
      useEditorModeShortcuts({ setWidthMode }),
    );

    act(() => {
      result.current.shortcuts
        .find((s) => s.label === "Full width")
        ?.onTrigger();
      result.current.shortcuts
        .find((s) => s.label === "Wide width")
        ?.onTrigger();
      result.current.shortcuts
        .find((s) => s.label === "Normal width")
        ?.onTrigger();
    });

    expect(setWidthMode.mock.calls.map(([mode]) => mode)).toEqual([
      "full",
      "wide",
      "normal",
    ]);
  });

  it("serialises the rich editor when opening source", () => {
    optIn(...OPT_IN_IDS);
    setModes("rich", false);
    const editor = { getMarkdown: () => "# serialised" } as unknown as Editor;
    act(() => {
      useActiveNoteStore.setState({ editor, sourceMarkdown: "stale" });
    });

    const { result } = renderHook(() => useEditorModeShortcuts());
    const openSource = result.current.shortcuts.find(
      (s) => s.label === "Open source editor",
    );
    act(() => {
      openSource?.onTrigger();
    });

    expect(useEditorSettings.getState().viewMode).toBe("source");
    expect(useActiveNoteStore.getState().sourceMarkdown).toBe("# serialised");
  });

  it("toggles insert mode through the I and Escape actions", () => {
    optIn(...OPT_IN_IDS);
    setModes("rich", false);
    const { result } = renderHook(() => useEditorModeShortcuts());

    act(() => {
      result.current.shortcuts
        .find((s) => s.label === "Enter insert mode")
        ?.onTrigger();
    });
    expect(useEditorSettings.getState().editMode).toBe(true);

    // Re-render against the new state so the contextual Escape appears.
    const { result: next } = renderHook(() => useEditorModeShortcuts());
    act(() => {
      next.current.shortcuts
        .find((s) => s.label === "Leave insert mode")
        ?.onTrigger();
    });
    expect(useEditorSettings.getState().editMode).toBe(false);
  });
});
