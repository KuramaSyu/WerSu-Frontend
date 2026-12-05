import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { getHistoryApi } from "../HistoryApi";
import {
  Activity,
  ActivityScore,
  type ActivityKind,
  type ActivityReply,
  type ActivityScoreReply,
  type HistoryFilter,
} from "../models/history";

// Use the registered singleton so the share-token provider installed on `Bootstrap` reaches this instance.
const historyApi = getHistoryApi();

export const historyQueryKeys = {
  all: ["history"] as const,
  activity: (filter: HistoryFilter) => ["history", "activity", filter] as const,
  mostUsed: (filter: HistoryFilter) =>
    ["history", "most-used", filter] as const,
  lastUsed: (limit: number, days: number) =>
    ["history", "last-used", limit, days] as const,
};

/** Fetches activity history rows for the given filter; gated on `filter.mode === "history"`. Returns the raw `ActivityReply[]` wire shape. */
export function useActivityHistory(
  filter: HistoryFilter,
): UseQueryResult<ActivityReply[], Error> {
  return useQuery({
    queryKey: historyQueryKeys.activity(filter),
    queryFn: () => historyApi.getActivityHistory(filter),
    enabled: filter.mode === "history",
  });
}

/** Activity kinds that count as "last used" (views and edits). */
const LAST_USED_ACTIONS: ActivityKind[] = ["note_viewed", "note_edited"];

/** Fetch twice as many rows as the user wants, both for the initial page and for each follow-up page. */
const LAST_USED_FETCH_MULTIPLIER = 2;

/** Safety cap so a backend that ignores `offset` can never loop forever. */
const LAST_USED_MAX_PAGES = 50;

/**
 * Fetches the newest unique notes the actor viewed or edited.
 *
 * A single note can dominate the top of the activity log (repeated view/edit
 * events), so a plain `limit` request could collapse to one row after
 * dedupe. We page through the log with an over-fetch of `limit * 2`, stopping
 * once we have that many unique note ids or the log is exhausted.
 */
export function useLastUsedActivity(
  limit: number,
  days: number,
): UseQueryResult<ActivityReply[], Error> {
  const pageSize = Math.max(limit * LAST_USED_FETCH_MULTIPLIER, 1);
  const targetUnique = Math.max(limit * LAST_USED_FETCH_MULTIPLIER, limit);

  return useQuery({
    queryKey: historyQueryKeys.lastUsed(limit, days),
    queryFn: async () => {
      const seen = new Set<string>();
      const rows: ActivityReply[] = [];
      let offset = 0;

      for (let page = 0; page < LAST_USED_MAX_PAGES; page += 1) {
        const batch = await historyApi.getActivityHistory({
          mode: "history",
          actions: LAST_USED_ACTIONS,
          limit: pageSize,
          offset,
          days,
        });
        if (batch.length === 0) break;

        for (const row of batch) {
          if (seen.has(row.note_id)) continue;
          seen.add(row.note_id);
          rows.push(row);
          if (rows.length >= targetUnique) break;
        }

        if (rows.length >= targetUnique) break;
        offset += batch.length;
        if (batch.length < pageSize) break;
      }

      return rows;
    },
    enabled: limit > 0,
  });
}

/** Fetches activity history rows and converts each row to the `Activity` wrapper class via `select`. */
export function useActivityHistoryEntries(
  filter: HistoryFilter,
): UseQueryResult<Activity[], Error> {
  return useQuery({
    queryKey: historyQueryKeys.activity(filter),
    queryFn: () => historyApi.getActivityHistory(filter),
    enabled: filter.mode === "history",
    select: (rows) => rows.map((r) => Activity.fromJson(r)),
  });
}

/** Fetches aggregated most-used note scores for the given filter; gated on `filter.mode === "most_used"`. Returns the raw `ActivityScoreReply[]` wire shape. */
export function useMostUsedActivity(
  filter: HistoryFilter,
): UseQueryResult<ActivityScoreReply[], Error> {
  return useQuery({
    queryKey: historyQueryKeys.mostUsed(filter),
    queryFn: () => historyApi.getMostUsed(filter),
    enabled: filter.mode === "most_used",
  });
}

/** Fetches aggregated most-used note scores and converts each row to the `ActivityScore` wrapper class via `select`. */
export function useMostUsedActivityEntries(
  filter: HistoryFilter,
): UseQueryResult<ActivityScore[], Error> {
  return useQuery({
    queryKey: historyQueryKeys.mostUsed(filter),
    queryFn: () => historyApi.getMostUsed(filter),
    enabled: filter.mode === "most_used",
    select: (rows) => rows.map((r) => ActivityScore.fromJson(r)),
  });
}
