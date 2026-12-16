import { useMemo } from "react";
import { formatCompactRelativeTime } from "../../utils/compactRelativeTime";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DeleteIcon from "@mui/icons-material/Delete";
import PublishIcon from "@mui/icons-material/Publish";
import ShareIcon from "@mui/icons-material/Share";
import LinkOffIcon from "@mui/icons-material/LinkOff";
import RestoreFromTrashIcon from "@mui/icons-material/RestoreFromTrash";
import InventoryIcon from "@mui/icons-material/Inventory";
import HistoryIcon from "@mui/icons-material/History";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import CreateNewFolderIcon from "@mui/icons-material/CreateNewFolder";
import DriveFileMoveIcon from "@mui/icons-material/DriveFileMove";
import FolderDeleteIcon from "@mui/icons-material/FolderDelete";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import VpnKeyOffIcon from "@mui/icons-material/VpnKeyOff";
import KeyIcon from "@mui/icons-material/Key";
import { queryClient } from "../../api/queryClient";
import { Note } from "../../api/models/search";
import type {
  AccessedAs,
  ActivityKind,
  HistoryFilter,
} from "../../api/models/history";
import { useActivityHistory } from "../../api/queries/historyQueries";
import { crumble } from "../../utils/stringCrumbler";
import { markdownPreview } from "../../utils/markdownPreview";

/** Cap on the description preview rendered per history row. */
const HISTORY_ROW_DESCRIPTION_CAP = 120;

/** Row shape consumed by the HistoryListPanel / IconTitleSubtitleRow row.
 *  Mirrors the union of ActivityReply + ActivityScoreReply, plus optional score for the Frequently Used panel. */
export interface HistoryRowEntry {
  /** Note id the row refers to. Required. */
  note_id: string;

  /** Activity event id; optional. */
  id?: string;
  /** User id that performed the action; optional. */
  actor_id?: string;
  /** How the actor was acting; optional. */
  accessed_as?: AccessedAs;
  /** Event kind; optional. */
  action?: ActivityKind;
  /** Directory id the event targeted; optional. */
  directory_id?: string;
  /** Role id the event targeted; optional. */
  role_id?: string;
  /** RFC3339 timestamp; optional (most-used rows do not emit one). */
  at?: string;
  /** JSON-encoded payload; optional. */
  metadata_json?: string;

  /** Most-used score; populated only for mode=most_used rows. */
  score?: number;

  /** Number of same-day events collapsed into this row; 1 (or omitted) for a single event. */
  count?: number;

  /** Pre-rendered note title; optional. */
  title?: string;
  /** Pre-rendered description preview; optional. */
  description?: string;
}

/** Visual variant of a row; each ActivityKind maps to its own variant
 *  so the panel can render distinct icons + labels + colours. Trending = score-bearing, unknown = no-action fallback. */
export type HistoryRowKind =
  | "created"
  | "edited"
  | "viewed"
  | "deleted"
  | "published"
  | "shared"
  | "unshared"
  | "restored"
  | "archived"
  | "version_restored"
  | "attachment_added"
  | "directory_created"
  | "directory_viewed"
  | "directory_edited"
  | "directory_deleted"
  | "role_granted"
  | "role_revoked"
  | "role_changed"
  | "trending"
  | "unknown";

/** Per-variant display metadata; icon / label changes happen here. Color is a MUI palette key so it re-themes with the rest of the app. */
export interface HistoryRowVariantMeta {
  /** MUI icon component. */
  icon: React.ComponentType<{
    fontSize?: "small" | "medium" | "large";
    color?:
      | "primary"
      | "secondary"
      | "success"
      | "warning"
      | "info"
      | "error";
  }>;
  /** Short caption rendered alongside the note title (e.g. "Edited"). */
  label: string;
  /** Verb used when the row carries a display name; rendered as `${titlePrefix} ${name}`.
   *  Omit for variants that do not target a named entity (roles, trending, unknown). */
  titlePrefix?: string;
  /** MUI palette key for the icon's color prop. */
  color: "primary" | "secondary" | "success" | "warning" | "info" | "error";
}

export const VARIANT_META: Record<HistoryRowKind, HistoryRowVariantMeta> = {
  created: {
    icon: AddIcon,
    label: "Created a Note",
    titlePrefix: "Created",
    color: "success",
  },
  edited: {
    icon: EditIcon,
    label: "Edited a Note",
    titlePrefix: "Edited",
    color: "info",
  },
  viewed: {
    icon: VisibilityIcon,
    label: "Viewed a Note",
    titlePrefix: "Viewed",
    color: "info",
  },
  deleted: {
    icon: DeleteIcon,
    label: "Deleted a Note",
    titlePrefix: "Deleted",
    color: "error",
  },
  published: {
    icon: PublishIcon,
    label: "Published a Note",
    titlePrefix: "Published",
    color: "primary",
  },
  shared: {
    icon: ShareIcon,
    label: "Created a Share",
    titlePrefix: "Shared",
    color: "primary",
  },
  unshared: {
    icon: LinkOffIcon,
    label: "Deleted a Share",
    titlePrefix: "Unshared",
    color: "warning",
  },
  restored: {
    icon: RestoreFromTrashIcon,
    label: "Restored a Note",
    titlePrefix: "Restored",
    color: "success",
  },
  archived: {
    icon: InventoryIcon,
    label: "Archived a Note",
    titlePrefix: "Archived",
    color: "warning",
  },
  version_restored: {
    icon: HistoryIcon,
    label: "Restored a Note Version",
    titlePrefix: "Restored version of",
    color: "success",
  },
  attachment_added: {
    icon: AttachFileIcon,
    label: "Added an Attachment",
    titlePrefix: "Added attachment to",
    color: "info",
  },
  directory_created: {
    icon: CreateNewFolderIcon,
    label: "Created a Book/Chapter",
    titlePrefix: "Created",
    color: "success",
  },
  directory_viewed: {
    icon: VisibilityIcon,
    label: "Viewed a Book/Chapter",
    titlePrefix: "Viewed",
    color: "info",
  },
  directory_edited: {
    icon: DriveFileMoveIcon,
    label: "Edited a Book/Chapter",
    titlePrefix: "Edited",
    color: "info",
  },
  directory_deleted: {
    icon: FolderDeleteIcon,
    label: "Deleted a Book/Chapter",
    titlePrefix: "Deleted",
    color: "error",
  },
  role_granted: {
    icon: VpnKeyIcon,
    label: "Granted a Role",
    color: "success",
  },
  role_revoked: {
    icon: VpnKeyOffIcon,
    label: "Revoked a Role",
    color: "error",
  },
  role_changed: { icon: KeyIcon, label: "Changed a Role", color: "warning" },
  trending: {
    icon: LocalFireDepartmentIcon,
    label: "Frequently used",
    color: "warning",
  },
  unknown: { icon: EditIcon, label: "Activity", color: "info" },
};

/** Maps every ActivityKind literal to its canonical HistoryRowKind; single source of truth for the view and helpers. */
export const ACTION_VARIANT: Record<ActivityKind, HistoryRowKind> = {
  note_viewed: "viewed",
  note_created: "created",
  note_edited: "edited",
  note_deleted: "deleted",
  note_published: "published",
  note_shared: "shared",
  note_unshared: "unshared",
  note_restored: "restored",
  note_archived: "archived",
  note_version_restored: "version_restored",
  note_attachment_added: "attachment_added",
  directory_created: "directory_created",
  directory_viewed: "directory_viewed",
  directory_edited: "directory_edited",
  directory_deleted: "directory_deleted",
  role_grant: "role_granted",
  role_revoke: "role_revoked",
  role_change: "role_changed",
};

/** Exhaustiveness guard for switches; ACTION_VARIANT is exhaustive by construction. @internal */
export const assertExhaustive = (value: never): never => {
  throw new Error(
    `HistoryRowFeatures: unhandled ${JSON.stringify(value)} -- update ACTION_VARIANT`,
  );
};

/** Union of actions that turn into the created variant. */
export const CREATED_ACTIONS: ReadonlySet<ActivityKind> = new Set<ActivityKind>(
  ["note_created", "directory_created"],
);

/** Note-target action prefixes. */
export const NOTE_TARGET_ACTIONS: ReadonlySet<ActivityKind> =
  new Set<ActivityKind>([
    "note_viewed",
    "note_created",
    "note_edited",
    "note_deleted",
    "note_published",
    "note_shared",
    "note_unshared",
    "note_restored",
    "note_archived",
    "note_version_restored",
    "note_attachment_added",
  ]);

/** Directory-target action prefixes. */
export const DIRECTORY_TARGET_ACTIONS: ReadonlySet<ActivityKind> =
  new Set<ActivityKind>([
    "directory_created",
    "directory_viewed",
    "directory_edited",
    "directory_deleted",
  ]);

/** Role-target action prefixes. */
export const ROLE_TARGET_ACTIONS: ReadonlySet<ActivityKind> =
  new Set<ActivityKind>(["role_grant", "role_revoke", "role_change"]);

/** Resolves the row variant from the entry: score -> "trending", action -> the variant in ACTION_VARIANT, missing -> "unknown". */
export const getHistoryRowKind = (entry: HistoryRowEntry): HistoryRowKind => {
  if (entry.score !== undefined) {
    return "trending";
  }
  if (entry.action === undefined) {
    return "unknown";
  }
  return ACTION_VARIANT[entry.action];
};

/** Returns the display metadata for an entry's variant (icon + caption + palette key). */
export const getHistoryRowMeta = (
  entry: HistoryRowEntry,
): HistoryRowVariantMeta => VARIANT_META[getHistoryRowKind(entry)];

/** Returns the short label string for an entry's variant (e.g. "Viewed", "Shared"). */
export const getHistoryRowVariantLabel = (entry: HistoryRowEntry): string =>
  VARIANT_META[getHistoryRowKind(entry)].label;

/** True when the entry carries an aggregated score. */
export const hasScore = (entry: HistoryRowEntry): boolean =>
  entry.score !== undefined;

/** True when the variant renders with a created icon. */
export const isCreatedRow = (entry: HistoryRowEntry): boolean =>
  getHistoryRowKind(entry) === "created";

/** True when the variant would render with the generic "edited" icon (a true plain edit, not viewed / shared / etc.). */
export const isEditedRow = (entry: HistoryRowEntry): boolean =>
  getHistoryRowKind(entry) === "edited";

/** True when the variant renders as trending (flame icon + score chip). Equivalent to hasScore. */
export const isTrendingRow = (entry: HistoryRowEntry): boolean =>
  getHistoryRowKind(entry) === "trending";

/** Per-action predicates; thin wrappers over ACTION_VARIANT so the wire between action and rendered icon stays single-sourced. */
export const isViewedRow = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined && ACTION_VARIANT[entry.action] === "viewed";

export const isPublishedRow = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined && ACTION_VARIANT[entry.action] === "published";

export const isSharedRow = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined &&
  (ACTION_VARIANT[entry.action] === "shared" ||
    ACTION_VARIANT[entry.action] === "unshared");

export const isDeletedRow = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined &&
  (ACTION_VARIANT[entry.action] === "deleted" ||
    ACTION_VARIANT[entry.action] === "directory_deleted");

export const isArchivedRow = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined && ACTION_VARIANT[entry.action] === "archived";

export const isRestoredRow = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined &&
  (ACTION_VARIANT[entry.action] === "restored" ||
    ACTION_VARIANT[entry.action] === "version_restored");

/** True when the entry's action targets a note. */
export const isNoteEvent = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined && NOTE_TARGET_ACTIONS.has(entry.action);

/** True when the entry's action targets a directory. */
export const isDirectoryEvent = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined && DIRECTORY_TARGET_ACTIONS.has(entry.action);

/** True when the entry's action targets a role. */
export const isRoleEvent = (entry: HistoryRowEntry): boolean =>
  entry.action !== undefined && ROLE_TARGET_ACTIONS.has(entry.action);

/** Formats an ISO timestamp into a human-friendly string; returns the raw input on parse failure. */
export const formatHistoryRowTimestamp = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return formatCompactRelativeTime(date);
};

/** True when key carries the entity id in any position. Accepts both
 *  production (..., entityId, userKey) and bare test (..., entityId) shapes. */
const keyMatchesEntity = (
  key: readonly unknown[],
  entityId: string,
): boolean => {
  for (const segment of key) {
    if (segment === entityId) return true;
  }
  return false;
};

/** If note or dir has a cache hit, return the display name; otherwise id or "". */
export const formatHistoryRowLabel = (entry: HistoryRowEntry): string => {
  if (entry.action?.startsWith("directory_")) {
    if (!entry.directory_id) {
      return "";
    }

    // fetch dir name and return name or id
    const matches = queryClient.getQueriesData<{
      display_name?: string;
      name?: string;
    }>({
      queryKey: ["directory"],
      exact: false,
    });
    for (const [key, data] of matches) {
      if (!data) continue;
      if (!keyMatchesEntity(key, entry.directory_id)) continue;
      return data.display_name || data.name || "";
    }
    return "";
  }
  if (!entry.note_id) {
    return "";
  }
  // return note name from cache or ""
  const matches = queryClient.getQueriesData<Note>({
    queryKey: ["notes"],
    exact: false,
  });
  for (const [key, data] of matches) {
    if (!data?.title) continue;
    if (!keyMatchesEntity(key, entry.note_id)) continue;
    return data.title;
  }
  return "";
};

/** Parses metadata_json for the snapshot keys the activity visitor emits.
 *  Note title: note_name (legacy note_title / generic title still tolerated); directory: directory_name (legacy directory_slug); share description under description. */
const parseRowMetadata = (
  metadata_json: string | undefined,
): {
  note_name?: string;
  note_title?: string;
  title?: string;
  note_content?: string;
  directory_name?: string;
  directory_slug?: string;
  description?: string;
  share_id?: string;
  access_as?: string;
} | null => {
  if (!metadata_json) {
    return null;
  }
  try {
    return JSON.parse(metadata_json);
  } catch {
    return null;
  }
};

/** Note actions that snapshot a share (row description comes from share.description, not note content). */
const SHARE_NOTE_ACTIONS: ReadonlySet<ActivityKind> = new Set<ActivityKind>([
  "note_shared",
  "note_unshared",
]);

/** Extracts the display title and (for notes) description preview from metadata_json.
 *  Returns empty strings for role events, malformed payloads, or rows without a snapshot. */
export const extractNoteMetadata = (
  row: HistoryRowEntry,
): { title: string; description: string } => {
  if (row.action === undefined) {
    return { title: "", description: "" };
  }
  const parsed = parseRowMetadata(row.metadata_json);
  if (parsed === null) {
    return { title: "", description: "" };
  }
  if (row.action.startsWith("note_")) {
    // Prefer note_name; fall back to legacy note_title / generic title.
    const title = parsed.note_name ?? parsed.note_title ?? parsed.title ?? "";
    // Share events carry the user-supplied share description, not note content.
    let description = "";
    if (SHARE_NOTE_ACTIONS.has(row.action)) {
      description = parsed.description ?? "";
    } else {
      // Strip tables / emphasis so preview shows "Name Description Platform".
      const content = parsed.note_content ?? "";
      description = content
        ? (crumble(
            markdownPreview(content, {
              maxLength: HISTORY_ROW_DESCRIPTION_CAP,
            }),
            HISTORY_ROW_DESCRIPTION_CAP,
          )[0] ?? "")
        : "";
    }
    return { title, description };
  }
  if (row.action.startsWith("directory_")) {
    // directory_name is the label; directory_slug is the older alias.
    const title = parsed.directory_name ?? parsed.directory_slug ?? "";
    return { title, description: "" };
  }
  // role_* events don't carry a user-facing label here.
  return { title: "", description: "" };
};

/** Resolves the display name for a row: pre-rendered title (score rows / lifted metadata),
 *  then the metadata snapshot, then the query cache. Returns "" when no name is known. */
export const formatHistoryRowName = (entry: HistoryRowEntry): string =>
  entry.title?.trim() ||
  extractNoteMetadata(entry).title.trim() ||
  formatHistoryRowLabel(entry);

/** Builds the row caption: "Edited <note name>" when a target name is available,
 *  otherwise the generic variant label (e.g. "Edited a Note"). */
export const formatHistoryRowTitle = (entry: HistoryRowEntry): string => {
  const meta = getHistoryRowMeta(entry);
  const name = formatHistoryRowName(entry);
  if (!meta.titlePrefix || !name) {
    return meta.label;
  }
  return `${meta.titlePrefix} ${name}`;
};

/** Local calendar day (YYYY-MM-DD) for grouping; falls back to the raw timestamp on parse failure. */
const historyRowDayKey = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

/** Id of the entity an event targets, used as part of the same-day grouping key. */
const historyRowTargetKey = (entry: HistoryRowEntry): string => {
  if (entry.action?.startsWith("directory_")) {
    return entry.directory_id ?? "";
  }
  if (entry.action?.startsWith("role_")) {
    return entry.role_id ?? "";
  }
  return entry.note_id;
};

/** Collapses repeated same-day activity on the same target (e.g. several edits of
 *  note X) into one row and records the update count. Rows are newest-first, so the
 *  first occurrence keeps the newest timestamp and position. Events without a day or
 *  action are left untouched rather than being grouped ambiguously. */
export const groupHistoryRowsByDay = (
  rows: readonly HistoryRowEntry[],
): HistoryRowEntry[] => {
  const grouped = new Map<string, HistoryRowEntry>();

  rows.forEach((row, index) => {
    const target = historyRowTargetKey(row);
    if (!row.at || !row.action || !target) {
      grouped.set(`event:${row.id ?? index}`, row);
      return;
    }

    const key = `${historyRowDayKey(row.at)}|${row.action}|${target}`;
    const existing = grouped.get(key);
    if (existing === undefined) {
      grouped.set(key, { ...row, count: 1 });
      return;
    }
    grouped.set(key, {
      ...existing,
      count: (existing.count ?? 1) + 1,
    });
  });

  return Array.from(grouped.values());
};

/** Target entity for the Recent Activity panel; mirrors the historical ActivityTarget shape. */
export type HistoryTarget =
  | { type: "note"; id: string }
  | { type: "directory"; id: string }
  | { type: "root" };

/** Resolved activity state for the panel. */
export interface HistoryState {
  rows: HistoryRowEntry[];
  isLoading: boolean;
  hasError: boolean;
}

/** Maps the panel's target to a HistoryFilter and fetches the rows; limit controls page size (default 8), days is the time window (default 30). */
export function useHistoryRows(
  target: HistoryTarget,
  limit: number = 8,
  days: number = 30,
  allUsers: boolean = false,
): HistoryState {
  // Stable filter object so react-query reuses the cache when target/limit/days/scope don't change.
  const filter = useMemo<HistoryFilter>(() => {
    const base: HistoryFilter = {
      mode: "history",
      actions: [
        "directory_created",
        "directory_deleted",
        "directory_edited",
        "note_created",
        "note_edited",
        "note_deleted",
        "note_published",
        "note_shared",
        "note_unshared",
      ],
      limit,
      days,
      ...(allUsers ? { all_users: true } : {}),
    };
    if (target.type === "note") {
      return { ...base, note_id: target.id };
    }
    if (target.type === "directory") {
      // HistoryFilter scopes by `directory_ids` (repeated query param);
      // the backend expands each root to its subtree. Using a singular
      // `directory_id` here silently dropped the filter server-side and
      // returned global activity.
      return { ...base, directory_ids: [target.id] };
    }
    return base;
  }, [target, limit, days, allUsers]);

  const result = useActivityHistory(filter);

  // ActivityReply rows are a structural superset of HistoryRowEntry; lift title / description from metadata_json so the view doesn't parse JSON.
  const rows: HistoryRowEntry[] = (result.data ?? []).map((row) => {
    const { title, description } = extractNoteMetadata(row);
    return {
      ...row,
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
    };
  });

  return {
    rows,
    isLoading: result.isLoading,
    hasError: result.isError,
  };
}
