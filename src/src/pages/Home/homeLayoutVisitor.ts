import type {
  HomeLayoutConfig,
  HomeWidgetConfig,
} from "./homeLayout";

/**
 * Visitor for turning a Home widget into any output representation.
 *
 * Each widget kind gets its own `visit*` method, so a new widget only
 * needs a new method here plus one case in `acceptHomeWidget`. New
 * formats (JSON today, YAML or a shareable compact string later) are
 * written as separate visitors and never touch the widget model.
 */
export interface HomeWidgetVisitor<R> {
  visitQuickCapture(widget: HomeWidgetConfig): R;
  visitFavourites(widget: HomeWidgetConfig): R;
  visitBooks(widget: HomeWidgetConfig): R;
  visitNotes(widget: HomeWidgetConfig): R;
}

/**
 * Visitor for a full layout. `C` is the converted column count, `W` the
 * converted widget, and `R` the final layout representation.
 */
export interface HomeLayoutVisitor<C, W, R, Row = C>
  extends HomeWidgetVisitor<W> {
  visitColumns(columns: number): C;
  visitRows(rows: number): Row;
  visitLayout(columns: C, rows: Row, widgets: W[]): R;
}

const exhaustive = (value: never): never => {
  throw new Error(`Unhandled home widget: ${String(value)}`);
};

/** Dispatch a widget to the matching `visit*` method on the visitor. */
export const acceptHomeWidget = <R>(
  widget: HomeWidgetConfig,
  visitor: HomeWidgetVisitor<R>,
): R => {
  switch (widget.id) {
    case "quickCapture":
      return visitor.visitQuickCapture(widget);
    case "favourites":
      return visitor.visitFavourites(widget);
    case "books":
      return visitor.visitBooks(widget);
    case "notes":
      return visitor.visitNotes(widget);
    default:
      return exhaustive(widget.id as never);
  }
};

/** Dispatch a whole layout to a visitor. */
export const acceptHomeLayout = <C, W, R, Row = C>(
  layout: HomeLayoutConfig,
  visitor: HomeLayoutVisitor<C, W, R, Row>,
): R => {
  const columns = visitor.visitColumns(layout.columns);
  const rows = visitor.visitRows(layout.rows);
  const widgets = layout.widgets.map((widget) =>
    acceptHomeWidget(widget, visitor),
  );
  return visitor.visitLayout(columns, rows, widgets);
};
