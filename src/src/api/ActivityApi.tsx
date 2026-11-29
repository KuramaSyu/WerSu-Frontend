import { BACKEND_BASE } from "../statics";
import type { NoteVersionSummaryReply } from "./models/activity";
import { apiRegistry, type ApiToken } from "./apiRegistry";

/**
 * Query parameters for directory activity requests.
 * Mirrors the REST API query params for activity endpoints.
 */
export interface DirectoryActivityQuery {
  /**
   * Root directories to read activity from. Children of every root are
   * resolved by the backend, so one entry already covers a whole subtree.
   */
  directory_ids?: string[];
  max_depth?: number;
  limit?: number;
  offset?: number;
}

/**
 * API surface for recent-activity queries.
 * Activity is represented as note version summaries.
 */
export interface IActivityApi {
  /**
   * Gets activity for the root (or the provided directory_ids).
   */
  getDirectoryActivity(
    query?: DirectoryActivityQuery,
  ): Promise<NoteVersionSummaryReply[]>;
  /**
   * Gets activity for a specific directory id (path-scoped endpoint).
   */
  getDirectoryActivityById(
    id: string,
    query?: DirectoryActivityQuery,
  ): Promise<NoteVersionSummaryReply[]>;
  /**
   * Gets activity for one or more directory ids.
   */
  getDirectoryActivityByIds(
    ids: string[],
    query?: DirectoryActivityQuery,
  ): Promise<NoteVersionSummaryReply[]>;
  /**
   * Gets activity for a specific note by listing its version summaries.
   */
  getNoteActivity(
    noteId: string,
    limit?: number,
    offset?: number,
  ): Promise<NoteVersionSummaryReply[]>;
}

/**
 * REST client for note and directory activity endpoints.
 */
export class ActivityApi implements IActivityApi {
  /** Logs REST errors consistently to ease debugging. */
  private logError(urlPart: string, error: unknown): void {
    console.error(
      `Error fetching ${BACKEND_BASE}${urlPart}:`,
      JSON.stringify(error),
    );
  }

  /**
   * Fetches activity for root or the query's directory_ids.
   */
  async getDirectoryActivity(
    query?: DirectoryActivityQuery,
  ): Promise<NoteVersionSummaryReply[]> {
    const url = new URL(`${BACKEND_BASE}/api/directories/activity`);
    this.appendDirectoryActivityQuery(url, query);

    return this.fetchActivity(url, "/api/directories/activity");
  }

  /**
   * Fetches activity scoped to a specific directory id.
   */
  async getDirectoryActivityById(
    id: string,
    query?: DirectoryActivityQuery,
  ): Promise<NoteVersionSummaryReply[]> {
    const url = new URL(`${BACKEND_BASE}/api/directories/${id}/activity`);

    // The path id is the root here; never append directory_ids again.
    this.appendActivityWindowQuery(url, query);

    return this.fetchActivity(url, `/api/directories/${id}/activity`);
  }

  /**
   * Fetches activity for multiple directory ids through the plural endpoint.
   */
  async getDirectoryActivityByIds(
    ids: string[],
    query?: DirectoryActivityQuery,
  ): Promise<NoteVersionSummaryReply[]> {
    const url = new URL(`${BACKEND_BASE}/api/directories/activity`);
    this.appendDirectoryActivityQuery(url, { ...query, directory_ids: ids });

    return this.fetchActivity(url, "/api/directories/activity");
  }

  /** Appends the repeated directory_ids filter plus pagination/depth. */
  private appendDirectoryActivityQuery(
    url: URL,
    query?: DirectoryActivityQuery,
  ): void {
    for (const id of query?.directory_ids ?? []) {
      if (id) {
        url.searchParams.append("directory_ids", id);
      }
    }
    this.appendActivityWindowQuery(url, query);
  }

  /** Appends the depth / pagination params shared by all activity calls. */
  private appendActivityWindowQuery(
    url: URL,
    query?: DirectoryActivityQuery,
  ): void {
    if (query?.max_depth !== undefined) {
      url.searchParams.append("max_depth", query.max_depth.toString());
    }
    if (query?.limit !== undefined) {
      url.searchParams.append("limit", query.limit.toString());
    }
    if (query?.offset !== undefined) {
      url.searchParams.append("offset", query.offset.toString());
    }
  }

  /**
   * Fetches activity for a note by listing version summaries.
   */
  async getNoteActivity(
    noteId: string,
    limit = 30,
    offset = 0,
  ): Promise<NoteVersionSummaryReply[]> {
    const url = new URL(`${BACKEND_BASE}/api/notes/${noteId}/versions`);
    // Basic pagination to keep payload sizes small.
    url.searchParams.append("limit", limit.toString());
    url.searchParams.append("offset", offset.toString());

    return this.fetchActivity(url, `/api/notes/${noteId}/versions`);
  }

  /**
   * Shared GET handler for activity-style endpoints.
   */
  private async fetchActivity(
    url: URL,
    urlPart: string,
  ): Promise<NoteVersionSummaryReply[]> {
    const response = await fetch(url.toString(), {
      method: "GET",
      credentials: "include",
    });

    // Return empty list on errors so UI can show an empty state.
    if (!response.ok) {
      this.logError(urlPart, `Response not ok: ${response.status}`);
      return [];
    }

    const payload = await response.json().catch((e) => {
      this.logError(urlPart, e);
      return null;
    });

    return (payload ?? []) as NoteVersionSummaryReply[];
  }
}

// Register the default singleton + a typed token so consumers can resolve
// it via `getActivityApi()`.
//
// IMPORTANT: broadcast-set + typed-token must be the SAME instance.
// See NoteApi for the bug history.
const activityApiSingleton = new ActivityApi();
apiRegistry.register(activityApiSingleton);
export const ACTIVITY_API_TOKEN: ApiToken<ActivityApi> = Symbol(
  "ActivityApi",
) as ApiToken<ActivityApi>;
apiRegistry.register(activityApiSingleton, ACTIVITY_API_TOKEN);

/**
 * Resolve the registered `ActivityApi` singleton.
 *
 * Throws if the API isn't registered — see `getNoteApi` for rationale.
 */
export function getActivityApi(): ActivityApi {
  return apiRegistry.get<ActivityApi>(ACTIVITY_API_TOKEN);
}
