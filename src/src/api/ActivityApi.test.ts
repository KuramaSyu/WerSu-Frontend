// Pin the wire shape of directory-activity calls. The plural
// `directory_ids` filter is repeated once per root; children are resolved
// by the backend and must not be expanded by the client.

import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivityApi } from "./ActivityApi";

const mockFetchOk = (body: unknown = []) => {
  const calls: string[] = [];
  const spy = vi.fn(async (url: string | URL | Request) => {
    calls.push(String(url));
    return {
      ok: true,
      status: 200,
      json: async () => body,
    } as Response;
  });
  vi.stubGlobal("fetch", spy);
  return { calls };
};

const queryOf = (url: string): URLSearchParams => new URL(url).searchParams;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ActivityApi directory wire shape", () => {
  it("sends repeated directory_ids for the plural query", async () => {
    const { calls } = mockFetchOk([]);

    await new ActivityApi().getDirectoryActivity({
      directory_ids: ["dir-1", "dir-2"],
      max_depth: 3,
      limit: 5,
      offset: 2,
    });

    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]);
    expect(url.pathname).toBe("/api/directories/activity");
    expect(url.searchParams.getAll("directory_ids")).toEqual([
      "dir-1",
      "dir-2",
    ]);
    expect(url.searchParams.has("directory_id")).toBe(false);
    expect(queryOf(calls[0]).get("max_depth")).toBe("3");
    expect(queryOf(calls[0]).get("limit")).toBe("5");
    expect(queryOf(calls[0]).get("offset")).toBe("2");
  });

  it("supports multiple roots through getDirectoryActivityByIds", async () => {
    const { calls } = mockFetchOk([]);

    await new ActivityApi().getDirectoryActivityByIds(["dir-a", "dir-b"], {
      limit: 1,
    });

    const url = new URL(calls[0]);
    expect(url.pathname).toBe("/api/directories/activity");
    expect(url.searchParams.getAll("directory_ids")).toEqual([
      "dir-a",
      "dir-b",
    ]);
    expect(url.searchParams.get("limit")).toBe("1");
  });

  it("keeps the path-scoped endpoint singular", async () => {
    const { calls } = mockFetchOk([]);

    await new ActivityApi().getDirectoryActivityById("dir-1", {
      limit: 1,
      max_depth: 1,
    });

    const url = new URL(calls[0]);
    expect(url.pathname).toBe("/api/directories/dir-1/activity");
    expect(url.searchParams.has("directory_ids")).toBe(false);
    expect(url.searchParams.has("directory_id")).toBe(false);
    expect(url.searchParams.get("limit")).toBe("1");
    expect(url.searchParams.get("max_depth")).toBe("1");
  });

  it("requests the root activity stream without directory filters", async () => {
    const { calls } = mockFetchOk([]);

    await new ActivityApi().getDirectoryActivity();

    const url = new URL(calls[0]);
    expect(url.pathname).toBe("/api/directories/activity");
    expect(url.search).toBe("");
  });
});
