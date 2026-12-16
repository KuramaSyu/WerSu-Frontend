import { useEditorPreferences as useEditorPreferencesQuery } from "../api/queries/editorPreferencesQueries";
import { useUserStore } from "../zustand/userStore";

/**
 * The signed-in user's synced editor UI preferences (with optimistic
 * updates for writes). Falls back to defaults while signed out or before
 * the cloud row loads.
 */
export function useEditorPreferences() {
  const userId = useUserStore((s) => s.user?.id ?? null);
  return useEditorPreferencesQuery(userId);
}
