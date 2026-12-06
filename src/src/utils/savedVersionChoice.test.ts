import { describe, expect, it } from "vitest";
import {
  getSavedVersionPrompt,
  formatCharacterAmount,
  formatSavedVersionTime,
} from "./savedVersionChoice";

const SAVED_AT = "2026-01-02T00:00:00Z";
const LOCAL_AT = Date.parse("2026-01-01T00:00:00Z");

describe("getSavedVersionPrompt", () => {
  it("returns prompt data when the saved version is newer and differs", () => {
    expect(
      getSavedVersionPrompt({
        savedVersionCreatedAt: SAVED_AT,
        savedUpdatedAt: SAVED_AT,
        localLastEditAt: LOCAL_AT,
        savedMarkdown: "saved body",
        localMarkdown: "old live body",
      }),
    ).toEqual({
      savedAt: Date.parse(SAVED_AT),
      localAt: LOCAL_AT,
      savedMarkdown: "saved body",
      localMarkdown: "old live body",
    });
  });

  it("does not prompt when the local variant is newer", () => {
    expect(
      getSavedVersionPrompt({
        savedVersionCreatedAt: SAVED_AT,
        localLastEditAt: Date.parse(SAVED_AT) + 1,
        savedMarkdown: "saved",
        localMarkdown: "live",
      }),
    ).toBeNull();
  });

  it("does not prompt when the bodies only differ by trailing whitespace", () => {
    expect(
      getSavedVersionPrompt({
        savedVersionCreatedAt: SAVED_AT,
        localLastEditAt: LOCAL_AT,
        savedMarkdown: "same body",
        localMarkdown: "same body\n\n",
      }),
    ).toBeNull();
  });

  it("does not prompt without a known local edit timestamp", () => {
    expect(
      getSavedVersionPrompt({
        savedVersionCreatedAt: SAVED_AT,
        localLastEditAt: null,
        savedMarkdown: "saved",
        localMarkdown: "live",
      }),
    ).toBeNull();
  });

  it("falls back to updated_at when the version list is unavailable", () => {
    expect(
      getSavedVersionPrompt({
        savedUpdatedAt: SAVED_AT,
        localLastEditAt: LOCAL_AT,
        savedMarkdown: "saved",
        localMarkdown: "live",
      }),
    ).not.toBeNull();
  });
});

describe("formatSavedVersionTime", () => {
  it("renders unknown for missing or invalid values", () => {
    expect(formatSavedVersionTime(undefined)).toBe("unknown");
    expect(formatSavedVersionTime("not-a-date")).toBe("unknown");
  });
});

describe("formatCharacterAmount", () => {
  it("formats the body length with locale grouping", () => {
    expect(formatCharacterAmount("abc")).toBe("3 chars");
    expect(formatCharacterAmount("a")).toBe("1 char");
    expect(formatCharacterAmount("x".repeat(1234))).toBe(
      `${new Intl.NumberFormat().format(1234)} chars`,
    );
  });
});
