import { useMemo } from "react";
import type { ActivityReply, HistoryFilter } from "../../api/models/history";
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
import { isReadmeNote } from "../../utils/readme";
import { markdownPreview } from "../../utils/markdownPreview";
import { NoteVisibilityScope } from "../../api/models/noteVisibility";
import {
  ruleHiddenForScope,
  useNoteVisibilityStore,
} from "../../zustand/useNoteVisibilityStore";

/** Cap on the description preview rendered per frequently-used row. */
const FREQUENTLY_USED_DESCRIPTION_CAP = 120;

/** Checks the raw activity metadata for the README title or content shape. */
const isReadmeActivityRow = (row: ActivityReply): boolean => {
  try {
    const parsed = JSON.parse(row.metadata_json ?? "{}") as {
      note_name?: string;
      note_title?: string;
      title?: string;
      note_content?: string;
    };
    const title = parsed.note_name ?? parsed.note_title ?? parsed.title;
    return isReadmeNote(title, parsed.note_content);
  } catch {
    return false;
  }
};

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
        !isReadmeNote(r.title, r.stripped_content) &&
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
        !isReadmeActivityRow(row) &&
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

/** Recency buckets used by the Last used panel. */
export type LastUsedGroupKey = "today" | "yesterday" | "thisWeek" | "earlier";

export interface LastUsedGroup {
  key: LastUsedGroupKey;
  label: string;
  rows: HistoryRowEntry[];
}

const LAST_USED_GROUP_ORDER: LastUsedGroupKey[] = [
  "today",
  "yesterday",
  "thisWeek",
  "earlier",
];

const LAST_USED_GROUP_LABEL: Record<LastUsedGroupKey, string> = {
  today: "Today",
  yesterday: "Yesterday",
  thisWeek: "This week",
  earlier: "Earlier",
};

/** Local midnight `offsetDays` from `now` (safe across DST changes). */
const localDayStart = (now: Date, offsetDays = 0): number =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays).getTime();

/** Bucket a row timestamp into Today / Yesterday / This week / Earlier. */
export function lastUsedGroupFor(
  iso: string | undefined,
  now: Date = new Date(),
): LastUsedGroupKey {
  if (!iso) {
    return "earlier";
  }
  const time = Date.parse(iso);
  if (Number.isNaN(time)) {
    return "earlier";
  }

  const todayStart = localDayStart(now);
  const yesterdayStart = localDayStart(now, -1);
  // Rolling seven-day window ending today (today/yesterday have their own
  // buckets, so "This week" covers the preceding days inside that window).
  const weekStart = localDayStart(now, -6);

  if (time >= todayStart) {
    return "today";
  }
  if (time >= yesterdayStart) {
    return "yesterday";
  }
  if (time >= weekStart) {
    return "thisWeek";
  }
  return "earlier";
}

/**
 * Groups Last used rows by recency while preserving newest-first access order
 * within each group. Empty groups are omitted.
 */
export function groupLastUsedRows(
  rows: readonly HistoryRowEntry[],
  now: Date = new Date(),
): LastUsedGroup[] {
  const grouped: Record<LastUsedGroupKey, HistoryRowEntry[]> = {
    today: [],
    yesterday: [],
    thisWeek: [],
    earlier: [],
  };

  for (const row of rows) {
    grouped[lastUsedGroupFor(row.at, now)].push(row);
  }

  return LAST_USED_GROUP_ORDER.map((key) => ({
    key,
    label: LAST_USED_GROUP_LABEL[key],
    rows: [...grouped[key]].sort((a, b) => {
      const aTime = a.at ? Date.parse(a.at) : Number.NaN;
      const bTime = b.at ? Date.parse(b.at) : Number.NaN;
      if (Number.isNaN(aTime) && Number.isNaN(bTime)) return 0;
      if (Number.isNaN(aTime)) return 1;
      if (Number.isNaN(bTime)) return -1;
      return bTime - aTime;
    }),
  })).filter((group) => group.rows.length > 0);
}

