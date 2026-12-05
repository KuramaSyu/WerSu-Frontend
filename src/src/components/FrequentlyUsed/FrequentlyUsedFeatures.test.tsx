// Regression: Last used collapsed to a single row when the newest activity
// entries all belonged to the same note. The fetcher now pages through the
// activity log until it has enough unique notes.

// @vitest-environment jsdom

import "../../test/setup";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { useLastUsedRows } from "./FrequentlyUsedFeatures";
import type { ActivityReply } from "../../api/models/history";
import { useNoteVisibilityStore } from "../../zustand/useNoteVisibilityStore";

const buildWrapper = (qc: QueryClient) =>
  ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );

const makeRows = (noteId: string, count: number): ActivityReply[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${noteId}-${index}`,
    actor_id: "user-1",
    accessed_as: "ACCESSED_AS_USER",
    action: "note_viewed",
    note_id: noteId,
    directory_id: "",
    role_id: "",
    at: "2026-01-01T00:00:00Z",
    metadata_json: JSON.stringify({ note_name: noteId }),
  }));

const makeOkResponse = (body: unknown): Response =>
  ({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
    text: async () => JSON.stringify(body),
  }) as unknown as Response;

beforeEach(() => {
  useNoteVisibilityStore.setState({ notes: {}, directories: {} });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useLastUsedRows", () => {
  it("pages past duplicate-heavy history until enough unique notes are found", async () => {
    const fetchSpy = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const offset = Number(url.searchParams.get("offset") ?? "0");
      if (offset === 0) {
        // The newest six events all belong to the same note.
        return makeOkResponse(makeRows("note-a", 6));
      }
      return makeOkResponse([
        ...makeRows("note-b", 1),
        ...makeRows("note-c", 1),
        ...makeRows("note-d", 1),
      ]);
    });
    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useLastUsedRows(3, 30), {
      wrapper: buildWrapper(qc),
    });

    await waitFor(() => expect(result.current.rows).toHaveLength(3));
    expect(result.current.rows.map((row) => row.note_id)).toEqual([
      "note-a",
      "note-b",
      "note-c",
    ]);

    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const first = new URL(String(fetchSpy.mock.calls[0][0]));
    expect(first.searchParams.get("limit")).toBe("6"); // double the visible limit
    expect(first.searchParams.get("offset")).toBe("0");
    expect(first.searchParams.get("days")).toBe("30");

    const second = new URL(String(fetchSpy.mock.calls[1][0]));
    expect(second.searchParams.get("limit")).toBe("6");
    expect(second.searchParams.get("offset")).toBe("6");
  });

  it("renders no more rows than the user requested", async () => {
    const fetchSpy = vi.fn(async () =>
      makeOkResponse(
        ["note-a", "note-b", "note-c", "note-d", "note-e", "note-f"].map(
          (noteId) => makeRows(noteId, 1)[0],
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useLastUsedRows(2, 30), {
      wrapper: buildWrapper(qc),
    });

    await waitFor(() => expect(result.current.rows).toHaveLength(2));
    expect(result.current.rows.map((row) => row.note_id)).toEqual([
      "note-a",
      "note-b",
    ]);
  });

  it("renders nothing when the requested limit is zero", async () => {
    const fetchSpy = vi.fn(async () =>
      makeOkResponse(makeRows("note-a", 3)),
    );
    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useLastUsedRows(0, 30), {
      wrapper: buildWrapper(qc),
    });

    expect(result.current.rows).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("does not fetch another page once the first page yields enough unique notes", async () => {
    const fetchSpy = vi.fn(async () =>
      makeOkResponse([
        ...makeRows("note-a", 1),
        ...makeRows("note-b", 1),
        ...makeRows("note-c", 1),
        ...makeRows("note-d", 1),
        ...makeRows("note-e", 1),
        ...makeRows("note-f", 1),
      ]),
    );
    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useLastUsedRows(3, 30), {
      wrapper: buildWrapper(qc),
    });

    await waitFor(() => expect(result.current.rows).toHaveLength(3));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
