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

import { useHistoryRows } from "./HistoryRowFeatures";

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
