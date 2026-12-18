// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import {
  registerNoteReferenceMenuResolver,
  resolveNoteReferenceMenuSource,
} from "./noteReferenceContextMenu";

describe("note reference context menu resolvers", () => {
  it("picks the nearest registered subtree", () => {
    const outer = document.createElement("span");
    const inner = document.createElement("div");
    const leaf = document.createElement("p");
    outer.appendChild(inner);
    inner.appendChild(leaf);

    const outerResolver = vi.fn(() => ({
      noteId: "note-outer",
      section: "",
    }));
    const innerResolver = vi.fn(() => ({
      noteId: "note-inner",
      section: "heading",
    }));
    registerNoteReferenceMenuResolver(outer, outerResolver);
    registerNoteReferenceMenuResolver(inner, innerResolver);

    const event = {
      target: leaf,
    } as unknown as MouseEvent;

    expect(resolveNoteReferenceMenuSource(event)).toEqual({
      noteId: "note-inner",
      section: "heading",
    });
    expect(innerResolver).toHaveBeenCalled();
    expect(outerResolver).not.toHaveBeenCalled();
  });

  it("returns null when no registered ancestor exists", () => {
    const element = document.createElement("div");
    const event = {
      target: element,
    } as unknown as MouseEvent;
    expect(resolveNoteReferenceMenuSource(event)).toBeNull();
  });
});
