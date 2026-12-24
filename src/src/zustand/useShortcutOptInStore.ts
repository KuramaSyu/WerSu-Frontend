import { useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { FeatureFlagName, useFeatureStore } from "./FeatureStore";
import { getAllOptInShortcutIds } from "../config/shortcuts";

/** Persisted storage key for the opt-in shortcut list. */
const STORAGE_KEY = "shortcut-opt-in-storage";

export interface ShortcutOptInState {
  /**
   * Ids of long-press shortcuts currently enabled while the opt-in
   * feature flag is on. Defaults to every opt-in shortcut so opting in
   * turns them all on; users can disable individual entries in the
   * configure modal. Escape shortcuts are never listed here because they
   * always stay active.
   */
  optedInShortcutIds: string[];
  /** Add or remove a shortcut id from the opt-in list. */
  setShortcutOptedIn: (id: string, optedIn: boolean) => void;
  /** Flip one shortcut's opt-in state. */
  toggleShortcutOptIn: (id: string) => void;
  /** Restore the default selection (every opt-in shortcut enabled). */
  reset: () => void;
}

/**
 * Persisted list of long-press shortcuts the user opted into.
 *
 * The shortcut catalogue marks most hold actions as `optIn`; those stay
 * dormant until their id is added here. Keeping this as a flat id list
 * makes opting in/out a simple list extension/removal and survives
 * catalogue changes without migrations.
 */
export const useShortcutOptInStore = create<ShortcutOptInState>()(
  persist(
    (set) => ({
      optedInShortcutIds: getAllOptInShortcutIds(),
      setShortcutOptedIn: (id, optedIn) =>
        set((state) => {
          const has = state.optedInShortcutIds.includes(id);
          if (has === optedIn) return state;
          return {
            optedInShortcutIds: optedIn
              ? [...state.optedInShortcutIds, id]
              : state.optedInShortcutIds.filter((entry) => entry !== id),
          };
        }),
      toggleShortcutOptIn: (id) =>
        set((state) => {
          const has = state.optedInShortcutIds.includes(id);
          return {
            optedInShortcutIds: has
              ? state.optedInShortcutIds.filter((entry) => entry !== id)
              : [...state.optedInShortcutIds, id],
          };
        }),
      reset: () => set({ optedInShortcutIds: getAllOptInShortcutIds() }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state) => ({
        optedInShortcutIds: state.optedInShortcutIds,
      }),
      merge: (persisted, current) => {
        // Defensive: an old/foreign shape must not crash the store.
        const p = (persisted ?? {}) as Partial<ShortcutOptInState>;
        const ids = Array.isArray(p.optedInShortcutIds)
          ? p.optedInShortcutIds.filter(
              (entry): entry is string => typeof entry === "string",
            )
          : getAllOptInShortcutIds();
        return { ...current, optedInShortcutIds: Array.from(new Set(ids)) };
      },
    },
  ),
);

const NO_OPTED_IN_IDS: string[] = [];

/**
 * The opted-in shortcut ids that are currently effective. The feature
 * flag is the master opt-in switch: while it is off the list is ignored
 * so only always-on shortcuts (Escape and combos) remain active.
 */
export function useEffectiveShortcutOptInIds(): string[] {
  const featureEnabled = useFeatureStore(
    (state) => state.flags[FeatureFlagName.LongPressShortcuts],
  );
  const optedInIds = useShortcutOptInStore(
    (state) => state.optedInShortcutIds,
  );
  return useMemo(
    () => (featureEnabled ? optedInIds : NO_OPTED_IN_IDS),
    [featureEnabled, optedInIds],
  );
}
