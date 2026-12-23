// ---------------------------------------------------------------------------
// versionChoice
// Shared helpers for the generic version-choice dialog: timestamp parsing,
// human-readable timestamps / character counts, and the recommendation
// heuristic used to highlight the version the user most likely wants.
// ---------------------------------------------------------------------------

export type VersionTimestamp = string | number | Date | null | undefined;

export interface VersionRecommendationInput {
  updatedAt?: VersionTimestamp;
  content?: string;
}

export function toEpochMs(value: VersionTimestamp): number | null {
  if (value === null || value === undefined || value === "") return null;
  const ms =
    value instanceof Date
      ? value.getTime()
      : typeof value === "number"
        ? value
        : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** Full, locale-aware timestamp used by the version panels. */
export function formatVersionTime(value: VersionTimestamp): string {
  const ms = toEpochMs(value);
  return ms === null ? "unknown" : new Date(ms).toLocaleString();
}

/** Compact character count shown beside each timestamp. */
export function formatCharacterCount(content: string): string {
  const count = [...content].length;
  return `${new Intl.NumberFormat().format(count)} char${count === 1 ? "" : "s"}`;
}

/**
 * Picks the version that is most likely the one to keep.
 *
 * The newer timestamp wins because it usually represents the latest state.
 * When timestamps are equal or unavailable, the longer version wins so a
 * truncated/empty variant does not beat a substantive one. Returns `null`
 * only when both versions are completely indistinguishable.
 */
export function recommendVersion(
  a: VersionRecommendationInput,
  b: VersionRecommendationInput,
): "a" | "b" | null {
  const aTime = toEpochMs(a.updatedAt);
  const bTime = toEpochMs(b.updatedAt);

  if (aTime !== null && bTime !== null && aTime !== bTime) {
    return aTime > bTime ? "a" : "b";
  }
  if (aTime !== null && bTime === null) return "a";
  if (aTime === null && bTime !== null) return "b";

  const aLength = [...(a.content ?? "")].length;
  const bLength = [...(b.content ?? "")].length;
  if (aLength !== bLength) return aLength > bLength ? "a" : "b";

  return null;
}
