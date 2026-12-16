import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatCompactRelativeTime } from "./compactRelativeTime";

describe("formatCompactRelativeTime", () => {
  const now = new Date("2026-01-15T12:00:00Z").getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const ago = (ms: number) => new Date(now - ms);

  it("clamps sub-minute ages to 1min", () => {
    expect(formatCompactRelativeTime(ago(5_000))).toBe("1min");
  });

  it("formats minutes, hours, days, weeks, months and years", () => {
    expect(formatCompactRelativeTime(ago(5 * 60_000))).toBe("5min");
    expect(formatCompactRelativeTime(ago(2 * 3_600_000))).toBe("2h");
    expect(formatCompactRelativeTime(ago(3 * 86_400_000))).toBe("3d");
    expect(formatCompactRelativeTime(ago(14 * 86_400_000))).toBe("2w");
    expect(formatCompactRelativeTime(ago(60 * 86_400_000))).toBe("2mo");
    expect(formatCompactRelativeTime(ago(400 * 86_400_000))).toBe("1y");
  });

  it("returns an empty string for invalid dates", () => {
    expect(formatCompactRelativeTime("not-a-date")).toBe("");
  });
});
