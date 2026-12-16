import { z } from "zod";

/** `key` selecting the editor UI preferences row. */
export const EDITOR_PREFERENCES_KEY = "editor-preferences";

/** Bump when the stored payload shape changes incompatibly. */
export const EDITOR_PREFERENCES_VERSION = 1;

/**
 * Payload stored in the `editor-preferences` preference row.
 *
 * Lives in the cloud `/api/preferences` blob (`scope: "user"`, key
 * `editor-preferences`) so editor UI choices follow the user across
 * devices automatically.
 */
export const EditorPreferencesDataSchema = z.object({
  version: z.number().int().nonnegative(),
  /**
   * Show the rich/source switch as its own floating action button.
   * When false (the default) it moves into the note editor's three-dot
   * speed dial.
   */
  sourceModeFab: z.boolean(),
});

export type EditorPreferencesData = z.infer<
  typeof EditorPreferencesDataSchema
>;

export function defaultEditorPreferencesData(): EditorPreferencesData {
  return {
    version: EDITOR_PREFERENCES_VERSION,
    sourceModeFab: false,
  };
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/**
 * Parse a stored editor preferences payload defensively.
 *
 * Returns `null` when the payload is absent or unrecognised so callers
 * fall back to defaults instead of throwing.
 */
export function parseEditorPreferencesData(
  value: unknown,
): EditorPreferencesData | null {
  const raw = typeof value === "string" ? safeJsonParse(value) : value;
  const result = EditorPreferencesDataSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Encode a payload for the API's `preferences_json` field. */
export function serializeEditorPreferencesData(
  data: EditorPreferencesData,
): string {
  return JSON.stringify(data);
}
