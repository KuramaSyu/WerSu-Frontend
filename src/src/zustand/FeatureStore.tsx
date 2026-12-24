import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Enum with all feature flag names for autocompletion.
 *
 * Add new flags here AND to `DEFAULT_FEATURE_FLAGS` so a missing
 * entry is a compile error, not a silent `undefined`.
 */
export enum FeatureFlagName {
  DeveloperMode = "DeveloperMode",
  /**
   * When true, the main content outlet and right rail paint
   * `palette.background.default` instead of the paper tone, so the
   * shell reads as one flat surface. On by default; users can turn
   * it off under Settings > Appearance > Layout.
   */
  FlatLayout = "FlatLayout",
  /**
   * When true, the MSW worker intercepts every `/api/*` request and
   * returns fixture data instead of hitting the real backend. Only
   * surfaced in the Settings UI when `DeveloperMode` is also on, so
   * end users cannot accidentally enable it.
   */
  UseFakeApi = "UseFakeApi",
  /**
   * When true, the theme generator dumps a step-by-step trace
   * (URL routing, fetch status, blob/image timing, vibrant
   * swatches, resolved palette) to the browser console. Only
   * surfaced in the Settings UI when `DeveloperMode` is also on.
   */
  ThemeDebug = "ThemeDebug",
  /**
   * When true, the AppBackground blur pipeline logs a one-line
   * summary to the browser console each time it starts bluring,
   * finishes a blur, or falls back to the raw URL. Off by
   * default; the per-frame cost is zero. Surfaced under the
   * developer settings, gated on `DeveloperMode`.
   */
  BlurredBackgroundDebug = "BlurredBackgroundDebug",
  /**
   * When true, the image upload pipeline (theme generator + IndexedDB
   * blob cache) dumps a step-by-step trace (file pick, downscale
   * timings, cache hits, IDB open/put timings, stuck writes) to the
   * browser console. Filter by `[bg-debug]`. Surfaced under the
   * developer settings, gated on `DeveloperMode`.
   */
  BackgroundImageDebug = "BackgroundImageDebug",
  /**
   * When true, the note editor surface blurs the theme background image
   * behind it. The amount is controlled by the Appearance settings
   * slider. Disable this for better performance on low-end devices.
   */
  NoteEditorBackgroundBlur = "NoteEditorBackgroundBlur",
  /**
   * When true (default), a blurred theme background is rendered with a
   * canvas and persisted to IndexedDB alongside the sharp source (two
   * cached copies). When false, the sharp source is fetched at display
   * resolution (1080p desktop / 720p mobile) and blurred on the fly at
   * render time instead, so only the source ends up in the cache.
   */
  PreRenderThemeBlur = "PreRenderThemeBlur",
  /**
   * Master switch for the low-end-device preset. Turning it on enables the
   * three sub-flags below; each can then be turned off individually.
   */
  PerformanceMode = "PerformanceMode",
  /** Suppress non-essential animation and CSS transitions. */
  ReduceMotion = "ReduceMotion",
  /** Skip the expensive blur pipelines for theme and editor backdrops. */
  DisableBlur = "DisableBlur",
  /** Keep image-derived theme colours but never paint the source image. */
  IgnoreBackgroundImage = "IgnoreBackgroundImage",
  /**
   * Master opt-in switch for long-press keyboard shortcuts. When off,
   * only Escape long-press actions stay active (plus combo shortcuts).
   * When on, the per-shortcut selections configured in Settings >
   * Shortcuts apply.
   */
  LongPressShortcuts = "LongPressShortcuts",
}

const FEATURE_FLAG_NAMES = Object.values(FeatureFlagName);

/**
 * Default values for every feature flag. Used both for reset and
 * as the hydration fallback when the persisted shape is missing a
 * flag (e.g. after we ship a new flag to a returning user).
 */
const DEFAULT_FEATURE_FLAGS: Record<FeatureFlagName, boolean> = {
  [FeatureFlagName.DeveloperMode]: false,
  [FeatureFlagName.FlatLayout]: true,
  [FeatureFlagName.UseFakeApi]: false,
  [FeatureFlagName.ThemeDebug]: false,
  [FeatureFlagName.BlurredBackgroundDebug]: false,
  [FeatureFlagName.BackgroundImageDebug]: false,
  [FeatureFlagName.NoteEditorBackgroundBlur]: true,
  [FeatureFlagName.PreRenderThemeBlur]: true,
  [FeatureFlagName.PerformanceMode]: false,
  [FeatureFlagName.ReduceMotion]: false,
  [FeatureFlagName.DisableBlur]: false,
  [FeatureFlagName.IgnoreBackgroundImage]: false,
  [FeatureFlagName.LongPressShortcuts]: false,
};

const isBooleanRecord = (value: unknown): value is Record<string, boolean> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Feature flag store.
 *
 * Flags are simple booleans for now — the `FeatureFlagName` enum
 * keeps the call sites type-safe, the store persists to
 * `localStorage` so a user's developer-mode choice survives
 * browser restarts, and the defensive `merge` keeps the store
 * crash-free if a persisted shape is missing or has unknown keys.
 */
interface FeatureFlagsState {
  flags: Record<FeatureFlagName, boolean>;
  setFlag: (name: FeatureFlagName, value: boolean) => void;
  /** Enable/disable performance mode and its sub-flags together. */
  setPerformanceMode: (enabled: boolean) => void;
  resetFlags: () => void;
}

export const useFeatureStore = create<FeatureFlagsState>()(
  persist(
    (set) => ({
      flags: { ...DEFAULT_FEATURE_FLAGS },
      setFlag: (name, value) =>
        set((state) => ({ flags: { ...state.flags, [name]: value } })),
      setPerformanceMode: (enabled) =>
        set((state) => ({
          flags: {
            ...state.flags,
            [FeatureFlagName.PerformanceMode]: enabled,
            [FeatureFlagName.ReduceMotion]: enabled,
            [FeatureFlagName.DisableBlur]: enabled,
            [FeatureFlagName.IgnoreBackgroundImage]: enabled,
          },
        })),
      resetFlags: () => set({ flags: { ...DEFAULT_FEATURE_FLAGS } }),
    }),
    {
      name: "feature-flags",
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state) => ({ flags: state.flags }),
      merge: (persisted, current) => {
        // Defensive: an old/foreign shape must not crash the store.
        const p = (persisted ?? {}) as Partial<FeatureFlagsState>;
        const persistedFlags = isBooleanRecord(p.flags) ? p.flags : {};
        const merged: Record<FeatureFlagName, boolean> = {
          ...DEFAULT_FEATURE_FLAGS,
        };
        for (const name of FEATURE_FLAG_NAMES) {
          const value = persistedFlags[name];
          merged[name] = typeof value === "boolean" ? value : merged[name];
        }
        return { ...current, flags: merged };
      },
    },
  ),
);
