import {
  HOME_LAYOUT_VERSION,
  isHomeWidgetId,
  sanitizeHomeLayout,
  type HomeDevice,
  type HomeLayoutConfig,
  type HomeWidgetConfig,
  type HomeWidgetId,
} from "./homeLayout";
import {
  acceptHomeLayout,
  type HomeLayoutVisitor,
} from "./homeLayoutVisitor";

/** Plain JSON shape for one widget. */
export interface SerializedHomeWidget {
  id: HomeWidgetId;
  col: number;
  row: number;
  span: number;
  rowSpan: number;
  visible: boolean;
  minDevice: HomeDevice;
}

/** Plain JSON shape for the whole layout. */
export interface SerializedHomeLayout {
  version: number;
  columns: number;
  rows: number;
  widgets: SerializedHomeWidget[];
}

const toSerializedWidget = (widget: HomeWidgetConfig): SerializedHomeWidget => ({
  id: widget.id,
  col: widget.col,
  row: widget.row,
  span: widget.span,
  rowSpan: widget.rowSpan,
  visible: widget.visible,
  minDevice: widget.minDevice,
});

/**
 * Visitor that converts the layout into the plain JSON representation.
 *
 * A YAML (or any other format) exporter can implement the same
 * `HomeLayoutVisitor<string, string, string>` interface without changing
 * the widget model or this file.
 */
export class JsonHomeLayoutVisitor
  implements HomeLayoutVisitor<number, SerializedHomeWidget, SerializedHomeLayout>
{
  visitColumns(columns: number): number {
    return columns;
  }

  visitRows(rows: number): number {
    return rows;
  }

  visitQuickCapture(widget: HomeWidgetConfig): SerializedHomeWidget {
    return toSerializedWidget(widget);
  }

  visitFavourites(widget: HomeWidgetConfig): SerializedHomeWidget {
    return toSerializedWidget(widget);
  }

  visitBooks(widget: HomeWidgetConfig): SerializedHomeWidget {
    return toSerializedWidget(widget);
  }

  visitNotes(widget: HomeWidgetConfig): SerializedHomeWidget {
    return toSerializedWidget(widget);
  }

  visitLayout(
    columns: number,
    rows: number,
    widgets: SerializedHomeWidget[],
  ): SerializedHomeLayout {
    return {
      version: HOME_LAYOUT_VERSION,
      columns,
      rows,
      widgets,
    };
  }
}

export const homeLayoutToSerialized = (
  layout: HomeLayoutConfig,
): SerializedHomeLayout =>
  acceptHomeLayout(layout, new JsonHomeLayoutVisitor());

export const exportHomeLayoutJson = (layout: HomeLayoutConfig): string =>
  JSON.stringify(homeLayoutToSerialized(layout), null, 2);

export type HomeLayoutImportResult =
  | { ok: true; config: HomeLayoutConfig }
  | { ok: false; error: string };

/**
 * Parse user-supplied JSON into a sanitised layout. Rejects input that is
 * not valid JSON or does not look like a layout at all; partial layouts
 * are accepted and completed with missing widgets by `sanitizeHomeLayout`.
 */
export const parseHomeLayoutJson = (
  json: string,
): HomeLayoutImportResult => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "parse error";
    return { ok: false, error: `Invalid JSON: ${detail}` };
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Expected a JSON object at the top level." };
  }

  const record = parsed as Record<string, unknown>;
  if (typeof record.columns !== "number" || !Number.isFinite(record.columns)) {
    return { ok: false, error: "`columns` must be a finite number." };
  }
  if (!Array.isArray(record.widgets)) {
    return { ok: false, error: "`widgets` must be an array." };
  }

  const hasKnownWidget = record.widgets.some(
    (entry) =>
      entry !== null &&
      typeof entry === "object" &&
      !Array.isArray(entry) &&
      isHomeWidgetId((entry as Record<string, unknown>).id),
  );
  if (!hasKnownWidget) {
    return { ok: false, error: "No known home widgets found in `widgets`." };
  }

  return { ok: true, config: sanitizeHomeLayout(record) };
};
