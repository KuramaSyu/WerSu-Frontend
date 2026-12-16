import { describe, expect, it } from "vitest";
import type { HistoryRowEntry } from "../RecentActivity/HistoryRowFeatures";
import { groupLastUsedRows, lastUsedGroupFor } from "./FrequentlyUsedFeatures";

describe("lastUsedGroupFor", () => {
  // Wednesday 15 Jan 2026, local noon.
  const now = new Date(2026, 0, 15, 12, 0, 0);

  it("buckets today, yesterday, this week and earlier", () => {
    expect(lastUsedGroupFor(new Date(2026, 0, 15, 9, 0, 0).toISOString(), now)).toBe("today");
    expect(lastUsedGroupFor(new Date(2026, 0, 14, 23, 0, 0).toISOString(), now)).toBe("yesterday");
    expect(lastUsedGroupFor(new Date(2026, 0, 12, 9, 0, 0).toISOString(), now)).toBe("thisWeek");
    expect(lastUsedGroupFor(new Date(2026, 0, 8, 9, 0, 0).toISOString(), now)).toBe("earlier");
  });

  it("falls back to earlier for missing or invalid dates", () => {
    expect(lastUsedGroupFor(undefined, now)).toBe("earlier");
    expect(lastUsedGroupFor("not-a-date", now)).toBe("earlier");
  });
});

describe("groupLastUsedRows", () => {
  const now = new Date(2026, 0, 15, 12, 0, 0);
  const row = (note_id: string, at: string): HistoryRowEntry => ({
    note_id,
    at,
    title: note_id,
  });

  it("groups rows in today/yesterday/week order and sorts by access date", () => {
    const groups = groupLastUsedRows(
      [
        row("old", new Date(2025, 11, 1).toISOString()),
        row("today-early", new Date(2026, 0, 15, 8, 0, 0).toISOString()),
        row("week", new Date(2026, 0, 11, 8, 0, 0).toISOString()),
        row("today-late", new Date(2026, 0, 15, 11, 0, 0).toISOString()),
        row("yesterday", new Date(2026, 0, 14, 15, 0, 0).toISOString()),
      ],
      now,
    );

    expect(groups.map((g) => g.label)).toEqual([
      "Today",
      "Yesterday",
      "This week",
      "Earlier",
    ]);
    expect(groups[0].rows.map((r) => r.note_id)).toEqual([
      "today-late",
      "today-early",
    ]);
    expect(groups[1].rows.map((r) => r.note_id)).toEqual(["yesterday"]);
    expect(groups[2].rows.map((r) => r.note_id)).toEqual(["week"]);
    expect(groups[3].rows.map((r) => r.note_id)).toEqual(["old"]);
  });

  it("omits empty groups", () => {
    const groups = groupLastUsedRows(
      [row("today", new Date(2026, 0, 15, 9, 0, 0).toISOString())],
      now,
    );
    expect(groups.map((g) => g.label)).toEqual(["Today"]);
  });
});
