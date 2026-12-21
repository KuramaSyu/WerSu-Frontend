import { useNavigate } from "react-router-dom";
import {
  groupLastUsedRows,
  useFrequentlyUsedRows,
  useLastUsedRows,
} from "./FrequentlyUsedFeatures";
import type { HistoryRowEntry } from "../RecentActivity/HistoryRowFeatures";
import type { MostUsedAlgorithm } from "../../api/models/history";
import { FeatureFlagName, useFeatureStore } from "../../zustand/FeatureStore";
import {
  HistoryListPanel,
  IconTitleSubtitleRow,
} from "../Panels/HistoryListPanel";
import { CopyNameMenu } from "../RightClick/CopyNameMenu";
import { NoteVisibilityScope } from "../../api/models/noteVisibility";

/**
 * Props for the FrequentlyUsedPanel component.
 */
export interface FrequentlyUsedPanelProps {
  /** Optional title override. */
  title?: string | null;
  /** Max number of items to fetch and render. */
  limit?: number;
  /** Scoring algorithm the backend aggregates with. */
  algorithm?: MostUsedAlgorithm;
  /** Only count activity within this many days. Omit for all time. */
  days?: number;
  /** Count at most one hit per note per day. */
  uniquePerDay?: boolean;
  /** Render dividers between rows. Defaults to true. */
  dividers?: boolean;
  /** Render the note content preview under each title. Defaults to false. */
  showDescription?: boolean;
  /** Optional colour override for note titles (e.g. the large panel uses primary.main). */
  titleColor?: string;
}

/**
 * Props for the LastUsedPanel component.
 */
export interface LastUsedPanelProps {
  /** Optional title override. */
  title?: string | null;
  /** Max number of items to fetch and render. */
  limit?: number;
  /** Time window the backend uses to scope the activity log. */
  days?: number;
  /** Render the note content preview under each title. Defaults to false. */
  showDescription?: boolean;
  /** Optional colour override for note titles (e.g. the large panel uses primary.main). */
  titleColor?: string;
}

/** Generic panel that shows frequently used notes.
 *  Data fetching via useFrequentlyUsedRows; rows rendered by IconTitleSubtitleRow with title only, no icon. */
export const FrequentlyUsedPanel: React.FC<FrequentlyUsedPanelProps> = ({
  title = "Frequently used",
  limit = 20,
  algorithm = "MOST_USED_ALGORITHM_LOG_COUNT",
  days,
  uniquePerDay,
  dividers = true,
  showDescription = false,
  titleColor,
}) => {
  const { rows, isLoading, hasError } = useFrequentlyUsedRows({
    limit,
    algorithm,
    days,
    uniquePerDay,
  });
  const navigate = useNavigate();
  const developerMode = useFeatureStore(
    (state) => state.flags[FeatureFlagName.DeveloperMode],
  );

  return (
    <HistoryListPanel
      title={title}
      rows={rows}
      isLoading={isLoading}
      hasError={hasError}
      loadingText="Loading frequently used notes..."
      errorText="Failed to load frequently used notes."
      emptyText="No frequently used notes yet."
      spacing={0.25}
      dividers={dividers}
      renderRow={(entry) => {
        const e = entry as HistoryRowEntry;
        return (
          <CopyNameMenu
            text={e.title ?? ""}
            targetId={e.note_id}
            note={
              e.note_id && !e.action?.startsWith("directory_")
                ? { id: e.note_id, title: e.title ?? "" }
                : undefined
            }
            visibilityScope={NoteVisibilityScope.FREQUENT_NOTES}
          >
            <IconTitleSubtitleRow
              title={e.title ?? ""}
              subtitle={showDescription ? e.description : undefined}
              bullet={!(showDescription && dividers)}
              titleColor={titleColor}
              onClick={() => navigate(`/n/${e.note_id}`)}
              developerDebug={developerMode ? JSON.stringify(e) : undefined}
            />
          </CopyNameMenu>
        );
      }}
    />
  );
};

/** Shows the most recently used notes, counting both views and edits.
 *  Defaults to the last 3 unique notes. Duplicates collapsed by note_id. Rows have no icon (flush left padding). */
export const LastUsedPanel: React.FC<LastUsedPanelProps> = ({
  title = "Last used",
  limit = 3,
  days = 30,
  showDescription = false,
  titleColor,
}) => {
  // The hook over-fetches (twice the requested limit), pages through
  // duplicate-heavy ranges, dedupes by note_id, and trims to `limit`.
  const { rows, isLoading, hasError } = useLastUsedRows(limit, days);
  const groups = groupLastUsedRows(rows);

  const navigate = useNavigate();
  const developerMode = useFeatureStore(
    (state) => state.flags[FeatureFlagName.DeveloperMode],
  );

  return (
    <HistoryListPanel
      title={title}
      rows={rows}
      groups={groups}
      isLoading={isLoading}
      hasError={hasError}
      loadingText="Loading last used notes..."
      errorText="Failed to load last used notes."
      emptyText="No recently viewed notes yet."
      spacing={0.25}
      renderRow={(entry) => {
        const e = entry as HistoryRowEntry;
        const key = e.id ?? e.note_id;
        return (
          <CopyNameMenu
            key={key}
            text={e.title ?? ""}
            targetId={e.note_id}
            note={
              e.note_id && !e.action?.startsWith("directory_")
                ? { id: e.note_id, title: e.title ?? "" }
                : undefined
            }
            visibilityScope={NoteVisibilityScope.RECENT_NOTES}
          >
            <IconTitleSubtitleRow
              title={e.title ?? ""}
              subtitle={showDescription ? e.description : undefined}
              bullet
              titleColor={titleColor}
              onClick={() => navigate(`/n/${e.note_id}`)}
              developerDebug={developerMode ? JSON.stringify(e) : undefined}
            />
          </CopyNameMenu>
        );
      }}
    />
  );
};
