// @vitest-environment jsdom

import "../../test/setup";

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useActiveNoteStore } from "../../zustand/editorStore";
import { useDraftStore } from "../../zustand/useDraftStore";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { useLeaveWriteMode } from "./useLeaveWriteMode";

const Harness: React.FC = () => {
  const { requestLeave, dialog } = useLeaveWriteMode();
  return (
    <>
      <button onClick={() => void requestLeave()}>leave</button>
      {dialog}
    </>
  );
};

const setNote = (content: string) => {
  useActiveNoteStore.setState({
    noteId: "n1",
    title: "Title",
    sourceMarkdown: content,
    getContent: () => content,
  });
};

beforeEach(() => {
  useDraftStore.getState().clearAll();
  useEditorSettings.setState({ editMode: true, viewMode: "rich" });
  useActiveNoteStore.setState({
    save: vi.fn().mockResolvedValue(undefined),
    isSaving: false,
  });
});

describe("useLeaveWriteMode", () => {
  it("autosaves a non-empty note and leaves write mode", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    useActiveNoteStore.setState({ save });
    setNote("Some content");

    render(<Harness />);
    fireEvent.click(screen.getByText("leave"));

    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
      expect(useEditorSettings.getState().editMode).toBe(false);
    });
    expect(
      screen.queryByTestId("save-before-read-dialog"),
    ).not.toBeInTheDocument();
  });

  it("prompts instead of saving when the note is empty", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    useActiveNoteStore.setState({ save });
    setNote("   ");

    render(<Harness />);
    fireEvent.click(screen.getByText("leave"));

    expect(
      await screen.findByTestId("save-before-read-dialog"),
    ).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(useEditorSettings.getState().editMode).toBe(true);

    // Skipping the save still leaves write mode.
    fireEvent.click(screen.getByText("Don't save"));
    await waitFor(() => {
      expect(useEditorSettings.getState().editMode).toBe(false);
    });
    expect(save).not.toHaveBeenCalled();
  });

  it("saves and leaves from the prompt", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    useActiveNoteStore.setState({ save });
    setNote("");

    render(<Harness />);
    fireEvent.click(screen.getByText("leave"));
    await screen.findByTestId("save-before-read-dialog");

    await act(async () => {
      fireEvent.click(screen.getByText("Save"));
    });

    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
      expect(useEditorSettings.getState().editMode).toBe(false);
    });
  });
});
