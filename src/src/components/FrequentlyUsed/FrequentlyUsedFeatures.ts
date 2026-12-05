import { useMemo } from "react";
import type { HistoryFilter } from "../../api/models/history";
import {
  useLastUsedActivity,
  useMostUsedActivity,
} from "../../api/queries/historyQueries";
import {
  extractNoteMetadata,
  type HistoryRowEntry,
  type HistoryState,
} from "../RecentActivity/HistoryRowFeatures";
import { crumble } from "../../utils/stringCrumbler";
import { markdownPreview } from "../../utils/markdownPreview";
import { NoteVisibilityScope } from "../../api/models/noteVisibility";
import {
  ruleHiddenForScope,
  useNoteVisibilityStore,
} from "../../zustand/useNoteVisibilityStore";

/** Cap on the description preview rendered per frequently-used row. */
const FREQUENTLY_USED_DESCRIPTION_CAP = 120;

/** Filter knobs accepted by `useFrequentlyUsedRows`. */
export interface FrequentlyUsedRowsOptions {
  /** Page size handed to the backend. */
  limit?: number;
  /** Scoring algorithm the backend aggregates with. */
  algorithm?: HistoryFilter["algorithm"];
  /** Only count activity within this many days. Omit for all time. */
  days?: number;
  /** Count at most one hit per note per day. */
  uniquePerDay?: boolean;
  /** Restrict to notes in any of these directories (backend-expanded). */
  directoryIds?: string[];
}

/** Fetches aggregated most-used rows for the Frequently Used panel; copies title and a 120-char description preview into each row. */
export function useFrequentlyUsedRows(
  options: FrequentlyUsedRowsOptions = {},
): HistoryState {
  const {
    limit = 8,
    algorithm = "MOST_USED_ALGORITHM_LOG_COUNT",
    days,
    uniquePerDay,
    directoryIds,
  } = options;

  const directoryKey = directoryIds?.join(",") ?? "";

  const filter = useMemo<HistoryFilter>(
    () => ({
      mode: "most_used",
      limit,
      algorithm,
      ...(days !== undefined ? { days } : {}),
      ...(uniquePerDay !== undefined ? { unique_per_day: uniquePerDay } : {}),
      ...(directoryIds && directoryIds.length > 0
        ? { directory_ids: directoryIds }
        : {}),
    }),
    // directoryKey captures the array contents for memo stability.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [limit, algorithm, days, uniquePerDay, directoryKey],
  );

  const result = useMostUsedActivity(filter);
  const hiddenNotes = useNoteVisibilityStore((state) => state.notes);

  // Map wire shape into shared HistoryRowEntry. Markdown strip + crumble enforce the 120-char cap.
  const rows: HistoryRowEntry[] = (result.data ?? [])
    .filter(
      (r) =>
        !ruleHiddenForScope(
          hiddenNotes,
          r.note_id,
          NoteVisibilityScope.FREQUENT_NOTES,
        ),
    )
    .map((r) => {
      const description = r.stripped_content
        ? (crumble(
            markdownPreview(r.stripped_content, {
              maxLength: FREQUENTLY_USED_DESCRIPTION_CAP,
            }),
            FREQUENTLY_USED_DESCRIPTION_CAP,
          )[0] ?? "")
        : "";
      return {
        note_id: r.note_id,
        score: r.score,
        title: r.title,
        description,
      };
    });

  return {
    rows,
    isLoading: result.isLoading,
    hasError: result.isError,
  };
}

/**
 * Fetches the most recent note interaction rows for the Last Used panel.
 * Both views and edits count, so a note the user only read still shows
 * up. Title / description are lifted from `metadata_json`.
 */
export function useLastUsedRows(
  limit: number = 3,
  days: number = 30,
): HistoryState {
  // useLastUsedActivity pages through the log until it has twice as many
  // unique notes as requested (or the log is exhausted), so repeated events
  // for a single note can no longer collapse the panel to one row.
  const result = useLastUsedActivity(limit, days);
  const hiddenNotes = useNoteVisibilityStore((state) => state.notes);

  // ActivityReply rows are a superset of HistoryRowEntry; lift title/description from metadata_json.
  const rawRows: HistoryRowEntry[] = (result.data ?? [])
    .filter(
      (row) =>
        !ruleHiddenForScope(
          hiddenNotes,
          row.note_id,
          NoteVisibilityScope.RECENT_NOTES,
        ),
    )
    .map((row) => {
      const { title, description } = extractNoteMetadata(row);
      return {
        ...row,
        ...(title ? { title } : {}),
        ...(description ? { description } : {}),
      };
    });

  // The query already deduped; trim again after hidden-note filtering.
  // The rendered list is always capped at the user's requested amount, even
  // though the query fetched extra rows internally to fill that amount.
  const visibleLimit = Math.max(0, Math.floor(limit));
  const seen = new Set<string>();
  const rows: HistoryRowEntry[] = [];
  for (const row of rawRows) {
    if (rows.length >= visibleLimit) break;
    if (seen.has(row.note_id)) continue;
    seen.add(row.note_id);
    rows.push(row);
  }

  return {
    rows,
    isLoading: result.isLoading,
    hasError: result.isError,
  };
}
