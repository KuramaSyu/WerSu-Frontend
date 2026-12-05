// Regression: the DirectoryView left-rail "Recent activity" panel used to
// send a singular `directory_id` query param. `/api/history` only honours
// the repeated `directory_ids` param, so the filter was silently dropped and
// the panel showed global activity instead of the current directory subtree.

// @vitest-environment jsdom

import "../../test/setup";

import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { useHistoryRows, formatHistoryRowTitle } from "./HistoryRowFeatures";

const buildWrapper = (qc: QueryClient) =>
  ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );

const makeOkResponse = (body: unknown = []): Response =>
  ({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
    text: async () => JSON.stringify(body),
  }) as unknown as Response;

const stubFetch = (): ReturnType<typeof vi.fn> => {
  const spy = vi.fn(() => Promise.resolve(makeOkResponse()));
  vi.stubGlobal("fetch", spy as unknown as typeof fetch);
  return spy;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useHistoryRows", () => {
  it("scopes directory activity via the repeated directory_ids param", async () => {
    const fetchSpy = stubFetch();
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    renderHook(
      () => useHistoryRows({ type: "directory", id: "dir-1" }),
      { wrapper: buildWrapper(qc) },
    );

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));

    const url = new URL(String(fetchSpy.mock.calls[0][0]));
    expect(url.pathname).toBe("/api/history");
    expect(url.searchParams.getAll("directory_ids")).toEqual(["dir-1"]);
    expect(url.searchParams.has("directory_id")).toBe(false);
  });

  it("sends no directory filter for the root target", async () => {
    const fetchSpy = stubFetch();
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    renderHook(() => useHistoryRows({ type: "root" }), {
      wrapper: buildWrapper(qc),
    });

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));

    const url = new URL(String(fetchSpy.mock.calls[0][0]));
    expect(url.searchParams.has("directory_ids")).toBe(false);
    expect(url.searchParams.has("directory_id")).toBe(false);
  });
});

describe("formatHistoryRowTitle", () => {
  it("appends the note name from metadata_json note_name", () => {
    expect(
      formatHistoryRowTitle({
        note_id: "note-1",
        action: "note_edited",
        metadata_json: JSON.stringify({ note_name: "Todo" }),
      }),
    ).toBe("Edited Todo");
  });

  it("falls back to the legacy note_title metadata key", () => {
    expect(
      formatHistoryRowTitle({
        note_id: "note-1",
        action: "note_viewed",
        metadata_json: JSON.stringify({ note_title: "Old Todo" }),
      }),
    ).toBe("Viewed Old Todo");
  });

  it("falls back to a generic metadata title key", () => {
    expect(
      formatHistoryRowTitle({
        note_id: "note-1",
        action: "note_edited",
        metadata_json: JSON.stringify({ title: "Metadata Todo" }),
      }),
    ).toBe("Edited Metadata Todo");
  });

  it("prefers an already-resolved top-level title", () => {
    expect(
      formatHistoryRowTitle({
        note_id: "note-1",
        action: "note_edited",
        title: "Backend Todo",
        metadata_json: JSON.stringify({ note_name: "Metadata Todo" }),
      }),
    ).toBe("Edited Backend Todo");
  });

  it("keeps the generic caption when no name is available", () => {
    expect(
      formatHistoryRowTitle({
        note_id: "note-1",
        action: "note_deleted",
      }),
    ).toBe("Deleted a Note");
  });

  it("names directory rows from directory_name", () => {
    expect(
      formatHistoryRowTitle({
        note_id: "",
        directory_id: "dir-1",
        action: "directory_edited",
        metadata_json: JSON.stringify({ directory_name: "Research" }),
      }),
    ).toBe("Edited Research");
  });

  it("leaves role captions unchanged", () => {
    expect(
      formatHistoryRowTitle({
        note_id: "",
        role_id: "role-1",
        action: "role_grant",
        title: "Admin",
      }),
    ).toBe("Granted a Role");
  });
});
