// ---------------------------------------------------------------------------
// savedVersionChoice
// Decides whether opening edit mode should prompt the user about a saved
// server version that is newer than the live / offline / draft variant
// currently loaded in the editor.
//
// The live variant is intentionally separate from the saved note (a Y.Doc
// can be ahead of the last save, and offline mode edits are browser-local).
// But when a newer version was saved elsewhere, silently editing the older
// live state is confusing. This helper only reports candidates; the modal
// owns the actual choice.
// ---------------------------------------------------------------------------

export interface SavedVersionPromptInput {
  /** Timestamp of the newest saved note version (`created_at`). */
  savedVersionCreatedAt?: string | number | null;
  /** Fallback timestamp of the saved note (`updated_at`). */
  savedUpdatedAt?: string | number | null;
  /** Last local edit of the live / offline / draft variant. */
  localLastEditAt?: number | null;
  /** Saved markdown shown by the REST note. */
  savedMarkdown: string;
  /** Current markdown in the live / offline editor. */
  localMarkdown: string;
}

export interface SavedVersionPromptData {
  /** Epoch ms of the newest saved version. */
  savedAt: number;
  /** Epoch ms of the last edit on the live / offline variant. */
  localAt: number;
  savedMarkdown: string;
  localMarkdown: string;
}

function toEpochMs(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const ms = typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function normalizeMarkdown(markdown: string): string {
  // Editor round-trips can add/remove a trailing newline. Treat that as
  // equal so the prompt never opens for pure whitespace drift.
  return markdown.replace(/\r\n/g, "\n").replace(/\s+$/u, "");
}

/**
 * Returns prompt data only when all of the following hold:
 *   - both timestamps are known,
 *   - the saved version is strictly newer than the local variant,
 *   - the two markdown bodies actually differ.
 */
export function getSavedVersionPrompt(
  input: SavedVersionPromptInput,
): SavedVersionPromptData | null {
  const savedAt = Math.max(
    toEpochMs(input.savedVersionCreatedAt) ?? 0,
    toEpochMs(input.savedUpdatedAt) ?? 0,
  );
  const localAt = input.localLastEditAt ?? null;
  if (savedAt <= 0 || localAt === null || !Number.isFinite(localAt)) {
    return null;
  }
  if (savedAt <= localAt) {
    return null;
  }
  if (
    normalizeMarkdown(input.savedMarkdown) ===
    normalizeMarkdown(input.localMarkdown)
  ) {
    return null;
  }
  return {
    savedAt,
    localAt,
    savedMarkdown: input.savedMarkdown,
    localMarkdown: input.localMarkdown,
  };
}

/** Compact character count shown beside each timestamp in the prompt. */
export function formatCharacterAmount(markdown: string): string {
  const count = [...markdown].length;
  return `${new Intl.NumberFormat().format(count)} char${count === 1 ? "" : "s"}`;
}

/** Full, locale-aware timestamp used by the prompt chips. */
export function formatSavedVersionTime(
  value: string | number | null | undefined,
): string {
  if (value === null || value === undefined || value === "") return "unknown";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "unknown" : date.toLocaleString();
}
