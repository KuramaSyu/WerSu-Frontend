/**
 * Pure model + layout helpers for the configurable Home page.
 *
 * The Home page is a template grid. Every widget occupies a rectangle
 * of grid cells: a starting column (`col`) and row (`row`), plus a
 * width (`span`) and height (`rowSpan`) measured in cells. The grid
 * itself has `columns` and `rows` cells. This file owns the defaults,
 * validation/sanitising, collision helpers and the final placement
 * pass; the persisted store lives in `zustand/useHomeLayoutStore.ts`
 * and serialisation lives in `homeLayoutSerialization.ts`.
 */

export const HOME_WIDGET_IDS = [
  "quickCapture",
  "favourites",
  "books",
  "notes",
] as const;

export type HomeWidgetId = (typeof HOME_WIDGET_IDS)[number];

export const HOME_WIDGET_LABELS: Record<HomeWidgetId, string> = {
  quickCapture: "Quick capture",
  favourites: "Favourite books",
  books: "All books",
  notes: "Notes & activity",
};

export const HOME_WIDGET_DESCRIPTIONS: Record<HomeWidgetId, string> = {
  quickCapture: "A compact title + body form that creates and opens a note.",
  favourites: "Books you have starred.",
  books: "Every root-level book on the selected shelf.",
  notes: "Drafts, recent activity and the note-list filters.",
};

export const MIN_HOME_GRID_COLUMNS = 1;
export const MAX_HOME_GRID_COLUMNS = 6;
export const MIN_HOME_GRID_ROWS = 1;
export const MAX_HOME_GRID_ROWS = 16;
export const HOME_LAYOUT_VERSION = 3;

/** Device classes used for per-device widget visibility. */
export const HOME_DEVICES = ["mobile", "tablet", "desktop", "xl"] as const;

export type HomeDevice = (typeof HOME_DEVICES)[number];

export const HOME_DEVICE_LABELS: Record<HomeDevice, string> = {
  mobile: "Mobile",
  tablet: "Tablet",
  desktop: "Desktop",
  xl: "XL (extra large)",
};

/** Ordering used to compare a widget's `minDevice` with the current device. */
export const HOME_DEVICE_RANK: Record<HomeDevice, number> = {
  mobile: 0,
  tablet: 1,
  desktop: 2,
  xl: 3,
};

export const isHomeDevice = (value: unknown): value is HomeDevice =>
  typeof value === "string" &&
  (HOME_DEVICES as readonly string[]).includes(value);

export interface HomeWidgetConfig {
  id: HomeWidgetId;
  /** 1-based starting column in the template grid. */
  col: number;
  /** 1-based starting row in the template grid. */
  row: number;
  /** Width of the widget, in grid columns. */
  span: number;
  /** Height of the widget, in grid rows. */
  rowSpan: number;
  /** Hidden widgets stay in the config so they can be re-enabled. */
  visible: boolean;
  /** Lowest device class that renders this widget. */
  minDevice: HomeDevice;
}

export interface HomeLayoutConfig {
  /** Number of columns in the desktop template grid. */
  columns: number;
  /** Number of rows in the template grid. */
  rows: number;
  /** Widget rectangles; order is only used for collision resolution. */
  widgets: HomeWidgetConfig[];
}

/**
 * Default layout: a compact 3×3 template. On desktop the XL-only quick
 * capture column drops out, so the remaining widgets automatically use
 * a tight two-column grid without a reserved empty strip.
 */
export const DEFAULT_HOME_LAYOUT: HomeLayoutConfig = {
  columns: 3,
  rows: 3,
  widgets: [
    {
      id: "quickCapture",
      col: 3,
      row: 1,
      span: 1,
      rowSpan: 2,
      visible: true,
      minDevice: "xl",
    },
    {
      id: "favourites",
      col: 1,
      row: 1,
      span: 1,
      rowSpan: 1,
      visible: true,
      minDevice: "mobile",
    },
    {
      id: "books",
      col: 1,
      row: 2,
      span: 2,
      rowSpan: 2,
      visible: true,
      minDevice: "mobile",
    },
    {
      id: "notes",
      col: 2,
      row: 1,
      span: 1,
      rowSpan: 1,
      visible: true,
      minDevice: "mobile",
    },
  ],
};

const clampInt = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Math.round(value)));

export const isHomeWidgetId = (value: unknown): value is HomeWidgetId =>
  typeof value === "string" &&
  (HOME_WIDGET_IDS as readonly string[]).includes(value);

export const clampHomeColumns = (columns: number): number =>
  clampInt(columns, MIN_HOME_GRID_COLUMNS, MAX_HOME_GRID_COLUMNS);

export const clampHomeRows = (rows: number): number =>
  clampInt(rows, MIN_HOME_GRID_ROWS, MAX_HOME_GRID_ROWS);

export const cloneHomeLayout = (layout: HomeLayoutConfig): HomeLayoutConfig => ({
  columns: layout.columns,
  rows: layout.rows,
  widgets: layout.widgets.map((widget) => ({ ...widget })),
});

/** Clamp a widget rectangle so it always fits inside the template grid. */
export const normalizeHomeWidget = (
  widget: HomeWidgetConfig,
  columns: number,
  rows: number,
): HomeWidgetConfig => {
  const safeColumns = clampHomeColumns(columns);
  const safeRows = clampHomeRows(rows);
  const span = clampInt(widget.span, 1, safeColumns);
  const rowSpan = clampInt(widget.rowSpan, 1, safeRows);
  const col = clampInt(widget.col, 1, safeColumns - span + 1);
  const row = clampInt(widget.row, 1, safeRows - rowSpan + 1);
  return {
    id: widget.id,
    col,
    row,
    span,
    rowSpan,
    visible: widget.visible,
    minDevice: widget.minDevice,
  };
};

export type HomeWidgetPlacement = Pick<
  HomeWidgetConfig,
  "col" | "row" | "span" | "rowSpan"
>;

/** True when two widget rectangles share at least one grid cell. */
export const homeWidgetsOverlap = (
  a: HomeWidgetPlacement,
  b: HomeWidgetPlacement,
): boolean =>
  a.col < b.col + b.span &&
  a.col + a.span > b.col &&
  a.row < b.row + b.rowSpan &&
  a.row + a.rowSpan > b.row;

/** True when a rectangle lies inside the grid bounds. */
export const isHomePlacementInBounds = (
  placement: HomeWidgetPlacement,
  columns: number,
  rows: number,
): boolean => {
  const safeColumns = clampHomeColumns(columns);
  const safeRows = clampHomeRows(rows);
  return (
    Number.isFinite(placement.col) &&
    Number.isFinite(placement.row) &&
    Number.isFinite(placement.span) &&
    Number.isFinite(placement.rowSpan) &&
    placement.col >= 1 &&
    placement.row >= 1 &&
    placement.span >= 1 &&
    placement.rowSpan >= 1 &&
    placement.col + placement.span - 1 <= safeColumns &&
    placement.row + placement.rowSpan - 1 <= safeRows
  );
};

/** True when a placement fits the grid and does not overlap another widget. */
export const isHomePlacementFree = (
  placement: HomeWidgetPlacement,
  widgets: HomeWidgetConfig[],
  columns: number,
  rows: number,
  ignoreId?: HomeWidgetId,
): boolean => {
  if (!isHomePlacementInBounds(placement, columns, rows)) {
    return false;
  }
  return widgets.every(
    (widget) => widget.id === ignoreId || !homeWidgetsOverlap(widget, placement),
  );
};

const defaultWidget = (id: HomeWidgetId): HomeWidgetConfig => {
  const match = DEFAULT_HOME_LAYOUT.widgets.find((widget) => widget.id === id);
  // Every id in HOME_WIDGET_IDS has a default entry.
  return { ...(match as HomeWidgetConfig) };
};

const cellsAvailable = (
  placement: HomeWidgetPlacement,
  placed: HomeWidgetConfig[],
): boolean => placed.every((widget) => !homeWidgetsOverlap(widget, placement));

/**
 * Find a free position inside the grid for `widget`. Prefers its desired
 * rectangle, then scans rows top-to-bottom. If the rectangle cannot fit
 * anywhere (e.g. the grid was shrunk aggressively), progressively
 * shrinks it so every widget still gets a deterministic slot.
 */
const resolveWidgetPlacement = (
  widget: HomeWidgetConfig,
  placed: HomeWidgetConfig[],
  columns: number,
  rows: number,
): HomeWidgetConfig => {
  const desired = normalizeHomeWidget(widget, columns, rows);
  if (cellsAvailable(desired, placed)) {
    return desired;
  }

  for (let span = desired.span; span >= 1; span -= 1) {
    for (let rowSpan = desired.rowSpan; rowSpan >= 1; rowSpan -= 1) {
      for (let row = 1; row <= rows - rowSpan + 1; row += 1) {
        for (let col = 1; col <= columns - span + 1; col += 1) {
          const candidate: HomeWidgetConfig = {
            ...desired,
            col,
            row,
            span,
            rowSpan,
          };
          if (cellsAvailable(candidate, placed)) {
            return candidate;
          }
        }
      }
    }
  }

  // Grid has fewer cells than widgets; keep a valid clamped rectangle.
  return desired;
};

/**
 * Coerce any unknown value (localStorage, pasted JSON, older versions)
 * into a complete, valid layout. Unknown / duplicate widgets are dropped,
 * missing known widgets are appended from the defaults, and overlapping
 * rectangles are relocated deterministically.
 */
export const sanitizeHomeLayout = (input: unknown): HomeLayoutConfig => {
  const record =
    input !== null && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const columns =
    typeof record.columns === "number" && Number.isFinite(record.columns)
      ? clampHomeColumns(record.columns)
      : DEFAULT_HOME_LAYOUT.columns;
  const rows =
    typeof record.rows === "number" && Number.isFinite(record.rows)
      ? clampHomeRows(record.rows)
      : DEFAULT_HOME_LAYOUT.rows;

  const rawWidgets = Array.isArray(record.widgets) ? record.widgets : [];
  const seen = new Set<HomeWidgetId>();
  const candidates: HomeWidgetConfig[] = [];

  for (const raw of rawWidgets) {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      continue;
    }
    const entry = raw as Record<string, unknown>;
    if (!isHomeWidgetId(entry.id) || seen.has(entry.id)) {
      continue;
    }
    seen.add(entry.id);
    const fallback = defaultWidget(entry.id);
    candidates.push(
      normalizeHomeWidget(
        {
          id: entry.id,
          col:
            typeof entry.col === "number" && Number.isFinite(entry.col)
              ? entry.col
              : fallback.col,
          row:
            typeof entry.row === "number" && Number.isFinite(entry.row)
              ? entry.row
              : fallback.row,
          span:
            typeof entry.span === "number" && Number.isFinite(entry.span)
              ? entry.span
              : fallback.span,
          rowSpan:
            typeof entry.rowSpan === "number" && Number.isFinite(entry.rowSpan)
              ? entry.rowSpan
              : fallback.rowSpan,
          visible:
            typeof entry.visible === "boolean"
              ? entry.visible
              : fallback.visible,
          minDevice: isHomeDevice(entry.minDevice)
            ? entry.minDevice
            : fallback.minDevice,
        },
        columns,
        rows,
      ),
    );
  }

  for (const id of HOME_WIDGET_IDS) {
    if (!seen.has(id)) {
      candidates.push(normalizeHomeWidget(defaultWidget(id), columns, rows));
    }
  }

  const widgets: HomeWidgetConfig[] = [];
  for (const candidate of candidates) {
    widgets.push(resolveWidgetPlacement(candidate, widgets, columns, rows));
  }

  return { columns, rows, widgets };
};

export interface PlacedHomeWidget extends HomeWidgetConfig {
  /** Kept for sorting/callers; equals the configured `row`. */
  row: number;
}

/**
 * Return the widgets that should render for a device at their configured
 * template coordinates. Hidden widgets and widgets whose `minDevice` is
 * above the current device are omitted. Rectangles never overlap because
 * the store/sanitiser always resolves collisions.
 */
export const layoutHomeWidgets = (
  layout: HomeLayoutConfig,
  device?: HomeDevice,
): PlacedHomeWidget[] => {
  const columns = clampHomeColumns(layout.columns);
  const rows = clampHomeRows(layout.rows);
  const placed: PlacedHomeWidget[] = [];

  for (const widget of layout.widgets) {
    if (!widget.visible) {
      continue;
    }
    const normalized = normalizeHomeWidget(widget, columns, rows);
    if (
      device !== undefined &&
      HOME_DEVICE_RANK[normalized.minDevice] > HOME_DEVICE_RANK[device]
    ) {
      continue;
    }
    placed.push({ ...normalized, visible: true });
  }

  return placed;
};
