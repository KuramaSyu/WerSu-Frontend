import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatCompactRelativeTime, formatFullRelativeTime } from "./compactRelativeTime";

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

describe("formatFullRelativeTime", () => {
  const now = new Date("2026-01-15T12:00:00Z").getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const ago = (ms: number) => new Date(now - ms);

  it("clamps sub-minute ages to 1 minute", () => {
    expect(formatFullRelativeTime(ago(5_000))).toBe("1 minute");
  });

  it("uses singular and plural full units", () => {
    expect(formatFullRelativeTime(ago(5 * 60_000))).toBe("5 minutes");
    expect(formatFullRelativeTime(ago(60 * 60_000))).toBe("1 hour");
    expect(formatFullRelativeTime(ago(2 * 3_600_000))).toBe("2 hours");
    expect(formatFullRelativeTime(ago(86_400_000))).toBe("1 day");
    expect(formatFullRelativeTime(ago(3 * 86_400_000))).toBe("3 days");
    expect(formatFullRelativeTime(ago(7 * 86_400_000))).toBe("1 week");
    expect(formatFullRelativeTime(ago(14 * 86_400_000))).toBe("2 weeks");
    expect(formatFullRelativeTime(ago(60 * 86_400_000))).toBe("2 months");
    expect(formatFullRelativeTime(ago(400 * 86_400_000))).toBe("1 year");
  });

  it("returns an empty string for invalid dates", () => {
    expect(formatFullRelativeTime("not-a-date")).toBe("");
  });
});
