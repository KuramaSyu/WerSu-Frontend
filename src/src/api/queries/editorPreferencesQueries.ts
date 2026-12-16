/*
  TanStack Query hook for the user's editor UI preferences.

  Stored as a keyed `/api/preferences` row (`scope: "user"`, key
  `"editor-preferences"`). Reads are shared through the normal
  preferences query cache, and writes PATCH-merge the row so unrelated
  keys survive.
*/

import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  EDITOR_PREFERENCES_KEY,
  EDITOR_PREFERENCES_VERSION,
  defaultEditorPreferencesData,
  parseEditorPreferencesData,
  serializeEditorPreferencesData,
  type EditorPreferencesData,
} from "../../models/editorPreferences";
import type {
  GetPreferencesEndpointReply,
  GetPreferencesEndpointRequest,
} from "../models/preferences";
import {
  preferencesKeys,
  useMergePreferences,
  usePreferences,
} from "./preferencesQueries";

export interface EditorPreferencesController {
  data: EditorPreferencesData;
  isLoading: boolean;
  isError: boolean;
  saving: boolean;
  setSourceModeFab: (value: boolean) => void;
}

/**
 * Read and update the signed-in user's editor UI preferences.
 *
 * The update is applied optimistically to the shared query cache so every
 * consumer (settings switch, note editor speed dials) reacts immediately
 * while the PATCH request syncs the value to the cloud.
 */
export function useEditorPreferences(
  userId: string | null,
): EditorPreferencesController {
  const queryClient = useQueryClient();
  const request = useMemo<GetPreferencesEndpointRequest>(
    () => ({
      scope: "user",
      target_id: userId ?? "",
      key: EDITOR_PREFERENCES_KEY,
    }),
    [userId],
  );

  const query = usePreferences(request);
  const merge = useMergePreferences();

  const data = useMemo(
    () =>
      parseEditorPreferencesData(query.data?.preferences_json) ??
      defaultEditorPreferencesData(),
    [query.data],
  );

  const setSourceModeFab = useCallback(
    (sourceModeFab: boolean) => {
      if (!userId) {
        return;
      }
      const queryKey = preferencesKeys.detail(request);
      const cached = queryClient.getQueryData<GetPreferencesEndpointReply>(
        queryKey,
      );
      const current =
        parseEditorPreferencesData(cached?.preferences_json) ?? data;
      const next: EditorPreferencesData = {
        ...current,
        version: EDITOR_PREFERENCES_VERSION,
        sourceModeFab,
      };
      const encoded = serializeEditorPreferencesData(next);

      queryClient.setQueryData<GetPreferencesEndpointReply>(queryKey, {
        scope: "user",
        target_id: userId,
        key: EDITOR_PREFERENCES_KEY,
        preferences_json: encoded,
      });

      merge.mutate(
        {
          scope: "user",
          target_id: userId,
          key: EDITOR_PREFERENCES_KEY,
          preferences_json: encoded,
        },
        {
          onError: () => {
            void queryClient.invalidateQueries({ queryKey });
          },
        },
      );
    },
    [userId, request, queryClient, merge, data],
  );

  return {
    data,
    isLoading: query.isLoading,
    isError: query.isError,
    saving: merge.isPending,
    setSourceModeFab,
  };
}
