// @vitest-environment jsdom

import "../../test/setup";

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { SmartTextReplacementChip } from "./SmartTextReplacementChip";
import {
  SMART_TEXT_REPLACEMENT_CHIP_MS,
  SMART_TEXT_REPLACEMENT_DISABLE_MS,
  SmartTextReplacement,
  getSmartTextReplacementState,
  smartTextReplacementPluginKey,
} from "./SmartTextReplacement";

function stubRects() {
  const rect = {
    top: 0,
    left: 0,
    bottom: 10,
    right: 10,
    width: 10,
    height: 10,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect;
  const rectList = [rect] as unknown as DOMRectList;
  Range.prototype.getClientRects = () => rectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.getClientRects = () => rectList;
  Element.prototype.getBoundingClientRect = () => rect;
}

function makeEditor(): Editor {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const editor = new Editor({
    element: el,
    extensions: [StarterKit, SmartTextReplacement],
    content: "<p>hello</p>",
  });
  editor.commands.focus("end");
  return editor;
}

function dispatchTextInput(editor: Editor, from: number, text: string) {
  const plugin = editor.state.plugins.find(
    (p) => p.spec.key === smartTextReplacementPluginKey,
  );
  const handler = plugin?.props.handleTextInput as
    | ((view: Editor["view"], from: number, to: number, text: string) => boolean)
    | undefined;
  if (!handler) throw new Error("SmartTextReplacement handleTextInput not found");
  return handler(editor.view, from, from, text);
}

function dispatchBackspace(editor: Editor): boolean {
  const plugin = editor.state.plugins.find(
    (p) => p.spec.key === smartTextReplacementPluginKey,
  );
  const handler = plugin?.props.handleKeyDown as
    | ((view: Editor["view"], event: { key: string }) => boolean)
    | undefined;
  if (!handler) throw new Error("SmartTextReplacement handleKeyDown not found");
  return Boolean(handler(editor.view, { key: "Backspace" }));
}

describe("SmartTextReplacementChip", () => {
  let editor: Editor | null = null;

  beforeEach(stubRects);

  afterEach(() => {
    editor?.destroy();
    editor = null;
  });

  it("shows the original text and disables completions on click", async () => {
    editor = makeEditor();
    render(<SmartTextReplacementChip editor={editor} />);

    act(() => {
      expect(dispatchTextInput(editor!, 6, "--")).toBe(true);
    });

    expect(await screen.findByText("--")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Undo this correction" }),
    ).toBeInTheDocument();

    const before = Date.now();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Disable completions for 30 seconds",
      }),
    );

    await waitFor(() => {
      expect(getSmartTextReplacementState(editor!.state).correction).toBeNull();
    });
    expect(
      getSmartTextReplacementState(editor!.state).disabledUntil,
    ).toBeGreaterThanOrEqual(before + SMART_TEXT_REPLACEMENT_DISABLE_MS);
  });

  it("undoes the correction from the chip", async () => {
    editor = makeEditor();
    render(<SmartTextReplacementChip editor={editor} />);

    act(() => {
      expect(dispatchTextInput(editor!, 6, "--")).toBe(true);
    });
    expect(await screen.findByText("--")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Undo this correction" }),
    );

    await waitFor(() => {
      expect(editor!.state.doc.textContent).toBe("hello--");
    });
    expect(getSmartTextReplacementState(editor!.state).correction).toBeNull();
  });

  it("hides the chip when Backspace undoes the correction", async () => {
    editor = makeEditor();
    render(<SmartTextReplacementChip editor={editor} />);

    act(() => {
      expect(dispatchTextInput(editor!, 6, "--")).toBe(true);
    });
    expect(await screen.findByText("--")).toBeInTheDocument();

    act(() => {
      expect(dispatchBackspace(editor!)).toBe(true);
    });

    await waitFor(() => {
      expect(screen.getByText("--")).not.toBeVisible();
    });
    expect(editor.state.doc.textContent).toBe("hello--");
    expect(getSmartTextReplacementState(editor.state).correction).toBeNull();
  });

  it("hides itself after ten seconds", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    try {
      editor = makeEditor();
      render(<SmartTextReplacementChip editor={editor} />);

      act(() => {
        expect(dispatchTextInput(editor!, 6, "--")).toBe(true);
      });
      expect(screen.getByText("--")).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(SMART_TEXT_REPLACEMENT_CHIP_MS + 25);
      });
      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(screen.getByText("--")).not.toBeVisible();
      expect(getSmartTextReplacementState(editor.state).correction).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
