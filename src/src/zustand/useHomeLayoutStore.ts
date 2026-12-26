import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  cloneHomeLayout,
  DEFAULT_HOME_LAYOUT,
  isHomePlacementFree,
  normalizeHomeWidget,
  sanitizeHomeLayout,
  type HomeLayoutConfig,
  type HomeWidgetConfig,
  type HomeWidgetId,
  type HomeWidgetPlacement,
} from "../pages/Home/homeLayout";
import {
  exportHomeLayoutJson,
  parseHomeLayoutJson,
} from "../pages/Home/homeLayoutSerialization";

/** Persisted storage key; versioned so shape changes can migrate safely. */
const STORAGE_KEY = "home-layout-storage";
const STORAGE_VERSION = 3;

export type HomeWidgetPatch = Partial<
  Pick<
    HomeWidgetConfig,
    "col" | "row" | "span" | "rowSpan" | "visible" | "minDevice"
  >
>;

export type HomeLayoutImportOutcome =
  | { ok: true }
  | { ok: false; error: string };

export interface HomeLayoutState extends HomeLayoutConfig {
  /** Change the number of grid columns; clamps every widget to fit. */
  setColumns: (columns: number) => void;
  /** Change the number of grid rows; clamps every widget to fit. */
  setRows: (rows: number) => void;
  /** Patch one widget (position/size/visibility) and resolve collisions. */
  updateWidget: (id: HomeWidgetId, patch: HomeWidgetPatch) => void;
  /**
   * Move/resize a widget to a concrete rectangle. Returns false (and
   * leaves state untouched) if the rectangle is out of bounds or
   * overlaps another widget.
   */
  placeWidget: (id: HomeWidgetId, placement: HomeWidgetPlacement) => boolean;
  /** Flip a widget's visibility. */
  toggleWidget: (id: HomeWidgetId) => void;
  /** Apply a full config (import / reset from elsewhere); sanitised. */
  applyConfig: (config: unknown) => void;
  /** Parse and apply a JSON layout. Leaves state untouched on error. */
  importJson: (json: string) => HomeLayoutImportOutcome;
  /** Serialise the current layout to pretty JSON. */
  exportJson: () => string;
  /** Restore the default Home layout. */
  reset: () => void;
}

const defaults = cloneHomeLayout(DEFAULT_HOME_LAYOUT);

const updateWidgetList = (
  widgets: HomeWidgetConfig[],
  id: HomeWidgetId,
  transform: (widget: HomeWidgetConfig) => HomeWidgetConfig,
): HomeWidgetConfig[] =>
  widgets.map((widget) => (widget.id === id ? transform(widget) : widget));

export const useHomeLayoutStore = create<HomeLayoutState>()(
  persist(
    (set, get) => ({
      ...defaults,
      setColumns: (columns) =>
        set((state) => {
          const next = sanitizeHomeLayout({
            columns,
            rows: state.rows,
            widgets: state.widgets,
          });
          return { columns: next.columns, rows: next.rows, widgets: next.widgets };
        }),
      setRows: (rows) =>
        set((state) => {
          const next = sanitizeHomeLayout({
            columns: state.columns,
            rows,
            widgets: state.widgets,
          });
          return { columns: next.columns, rows: next.rows, widgets: next.widgets };
        }),
      updateWidget: (id, patch) =>
        set((state) => {
          const next = sanitizeHomeLayout({
            columns: state.columns,
            rows: state.rows,
            widgets: updateWidgetList(state.widgets, id, (widget) =>
              normalizeHomeWidget(
                { ...widget, ...patch },
                state.columns,
                state.rows,
              ),
            ),
          });
          return { columns: next.columns, rows: next.rows, widgets: next.widgets };
        }),
      placeWidget: (id, placement) => {
        const state = get();
        const existing = state.widgets.find((widget) => widget.id === id);
        if (!existing) {
          return false;
        }
        if (
          !isHomePlacementFree(
            placement,
            state.widgets,
            state.columns,
            state.rows,
            id,
          )
        ) {
          return false;
        }
        const next = normalizeHomeWidget(
          { ...existing, ...placement },
          state.columns,
          state.rows,
        );
        set({
          widgets: updateWidgetList(state.widgets, id, () => next),
        });
        return true;
      },
      toggleWidget: (id) =>
        set((state) => ({
          widgets: updateWidgetList(state.widgets, id, (widget) => ({
            ...widget,
            visible: !widget.visible,
          })),
        })),
      applyConfig: (config) =>
        set(() => {
          const next = sanitizeHomeLayout(config);
          return { columns: next.columns, rows: next.rows, widgets: next.widgets };
        }),
      importJson: (json) => {
        const result = parseHomeLayoutJson(json);
        if (!result.ok) {
          return { ok: false, error: result.error };
        }
        set({
          columns: result.config.columns,
          rows: result.config.rows,
          widgets: result.config.widgets,
        });
        return { ok: true };
      },
      exportJson: () => {
        const { columns, rows, widgets } = get();
        return exportHomeLayoutJson({ columns, rows, widgets });
      },
      reset: () => set(cloneHomeLayout(DEFAULT_HOME_LAYOUT)),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: STORAGE_VERSION,
      partialize: (state) => ({
        columns: state.columns,
        rows: state.rows,
        widgets: state.widgets,
      }),
      merge: (persisted, current) => {
        // Older or hand-edited localStorage must never crash the page.
        const p = (persisted ?? {}) as Partial<HomeLayoutConfig>;
        const safe = sanitizeHomeLayout({
          columns: p.columns,
          rows: p.rows,
          widgets: p.widgets,
        });
        return {
          ...current,
          columns: safe.columns,
          rows: safe.rows,
          widgets: safe.widgets,
        };
      },
    },
  ),
);
