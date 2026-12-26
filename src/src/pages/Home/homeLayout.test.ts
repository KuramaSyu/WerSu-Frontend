// Unit tests for the Home template-grid model, placement helpers and
// serialisation visitor.

import { describe, expect, it } from "vitest";

import {
  DEFAULT_HOME_LAYOUT,
  isHomePlacementFree,
  layoutHomeWidgets,
  sanitizeHomeLayout,
  type HomeLayoutConfig,
} from "./homeLayout";
import {
  acceptHomeLayout,
  type HomeLayoutVisitor,
} from "./homeLayoutVisitor";
import {
  exportHomeLayoutJson,
  homeLayoutToSerialized,
  parseHomeLayoutJson,
} from "./homeLayoutSerialization";

describe("homeLayout", () => {
  it("places the default layout on the 3x3 template grid", () => {
    const placed = layoutHomeWidgets(DEFAULT_HOME_LAYOUT);
    const byId = Object.fromEntries(placed.map((widget) => [widget.id, widget]));

    expect(byId.quickCapture).toMatchObject({
      col: 3,
      row: 1,
      span: 1,
      rowSpan: 2,
    });
    expect(byId.favourites).toMatchObject({
      col: 1,
      row: 1,
      span: 1,
      rowSpan: 1,
    });
    expect(byId.notes).toMatchObject({ col: 2, row: 1, span: 1, rowSpan: 1 });
    expect(byId.books).toMatchObject({ col: 1, row: 2, span: 2, rowSpan: 2 });
  });

  it("drops hidden widgets and keeps configured rectangles", () => {
    const layout: HomeLayoutConfig = {
      columns: 3,
      rows: 3,
      widgets: [
        {
          id: "quickCapture",
          col: 3,
          row: 1,
          span: 2,
          rowSpan: 2,
          visible: true,
          minDevice: "xl",
        },
        {
          id: "books",
          col: 1,
          row: 3,
          span: 1,
          rowSpan: 1,
          visible: true,
          minDevice: "mobile",
        },
        {
          id: "notes",
          col: 1,
          row: 1,
          span: 2,
          rowSpan: 1,
          visible: false,
          minDevice: "mobile",
        },
      ],
    };
    const placed = layoutHomeWidgets(layout);
    expect(placed.map((widget) => widget.id)).not.toContain("notes");
    // span 2 at col 3 is shifted left to fit the 3-column grid.
    expect(placed[0]).toMatchObject({ col: 2, row: 1, span: 2, rowSpan: 2 });
    expect(placed[1]).toMatchObject({ col: 1, row: 3, span: 1, rowSpan: 1 });
  });

  it("only renders quick capture on xl and filters below a widget minDevice", () => {
    const desktopIds = layoutHomeWidgets(DEFAULT_HOME_LAYOUT, "desktop").map(
      (widget) => widget.id,
    );
    expect(desktopIds).not.toContain("quickCapture");
    expect(desktopIds).toEqual(["favourites", "books", "notes"]);

    const xlIds = layoutHomeWidgets(DEFAULT_HOME_LAYOUT, "xl").map(
      (widget) => widget.id,
    );
    expect(xlIds).toContain("quickCapture");

    const layout: HomeLayoutConfig = {
      columns: 3,
      rows: 2,
      widgets: [
        {
          id: "books",
          col: 1,
          row: 1,
          span: 2,
          rowSpan: 1,
          visible: true,
          minDevice: "desktop",
        },
        {
          id: "notes",
          col: 1,
          row: 2,
          span: 2,
          rowSpan: 1,
          visible: true,
          minDevice: "mobile",
        },
      ],
    };
    expect(layoutHomeWidgets(layout, "tablet").map((w) => w.id)).toEqual([
      "notes",
    ]);
    expect(layoutHomeWidgets(layout, "desktop").map((w) => w.id)).toEqual([
      "books",
      "notes",
    ]);
  });

  it("completes partial configs with defaults and resolves overlaps", () => {
    const config = sanitizeHomeLayout({
      columns: 99,
      rows: 99,
      widgets: [
        {
          id: "books",
          col: -5,
          row: -5,
          span: 99,
          rowSpan: 99,
          visible: false,
        },
      ],
    });
    expect(config.columns).toBe(6);
    expect(config.rows).toBe(16);
    expect(config.widgets).toHaveLength(DEFAULT_HOME_LAYOUT.widgets.length);
    expect(config.widgets.find((w) => w.id === "books")).toMatchObject({
      col: 1,
      row: 1,
      span: 6,
      rowSpan: 16,
      visible: false,
    });

    // Two widgets requesting the same cell must not overlap afterwards.
    const overlapping = sanitizeHomeLayout({
      columns: 2,
      rows: 2,
      widgets: [
        { id: "books", col: 1, row: 1, span: 1, rowSpan: 1, visible: true },
        { id: "notes", col: 1, row: 1, span: 1, rowSpan: 1, visible: true },
      ],
    });
    const books = overlapping.widgets.find((w) => w.id === "books");
    const notes = overlapping.widgets.find((w) => w.id === "notes");
    expect(books).toBeDefined();
    expect(notes).toBeDefined();
    expect(books).not.toEqual(
      expect.objectContaining({ col: notes?.col, row: notes?.row }),
    );
  });

  it("detects free vs overlapping placements", () => {
    const widgets = DEFAULT_HOME_LAYOUT.widgets;
    expect(
      isHomePlacementFree(
        { col: 1, row: 1, span: 1, rowSpan: 1 },
        widgets,
        DEFAULT_HOME_LAYOUT.columns,
        DEFAULT_HOME_LAYOUT.rows,
        "favourites",
      ),
    ).toBe(true);
    expect(
      isHomePlacementFree(
        { col: 2, row: 1, span: 1, rowSpan: 1 },
        widgets,
        DEFAULT_HOME_LAYOUT.columns,
        DEFAULT_HOME_LAYOUT.rows,
        "favourites",
      ),
    ).toBe(false);
    expect(
      isHomePlacementFree(
        { col: 3, row: 1, span: 2, rowSpan: 1 },
        widgets,
        DEFAULT_HOME_LAYOUT.columns,
        DEFAULT_HOME_LAYOUT.rows,
        "favourites",
      ),
    ).toBe(false);
  });
});

describe("homeLayout visitor serialisation", () => {
  it("exports through the visitor and round-trips JSON", () => {
    const json = exportHomeLayoutJson(DEFAULT_HOME_LAYOUT);
    const parsed = parseHomeLayoutJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.config).toEqual(DEFAULT_HOME_LAYOUT);
    }
    expect(homeLayoutToSerialized(DEFAULT_HOME_LAYOUT)).toMatchObject({
      version: 3,
      columns: 3,
      rows: 3,
    });
  });

  it("allows a custom visitor (e.g. YAML later) without touching widgets", () => {
    const yamlish = acceptHomeLayout<string, string, string>(
      DEFAULT_HOME_LAYOUT,
      {
        visitColumns: (columns) => `columns: ${columns}`,
        visitRows: (rows) => `rows: ${rows}`,
        visitQuickCapture: (widget) => `  - ${widget.id}`,
        visitFavourites: (widget) => `  - ${widget.id}`,
        visitBooks: (widget) => `  - ${widget.id}`,
        visitNotes: (widget) => `  - ${widget.id}`,
        visitLayout: (columns, rows, widgets) =>
          [columns, rows, ...widgets].join("\n"),
      } satisfies HomeLayoutVisitor<string, string, string>,
    );
    expect(yamlish).toContain("columns: 3");
    expect(yamlish).toContain("rows: 3");
    expect(yamlish).toContain("- quickCapture");
    expect(yamlish).toContain("- notes");
  });

  it("round-trips minDevice and allows any widget to target xl", () => {
    const json = JSON.stringify({
      version: 3,
      columns: 3,
      rows: 3,
      widgets: [
        {
          id: "books",
          col: 1,
          row: 1,
          span: 2,
          rowSpan: 1,
          visible: true,
          minDevice: "desktop",
        },
        {
          id: "quickCapture",
          col: 3,
          row: 1,
          span: 1,
          rowSpan: 2,
          visible: true,
          minDevice: "mobile",
        },
      ],
    });
    const parsed = parseHomeLayoutJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.config.widgets.find((w) => w.id === "books")?.minDevice)
        .toBe("desktop");
      expect(
        parsed.config.widgets.find((w) => w.id === "quickCapture")?.minDevice,
      ).toBe("mobile");
    }
  });

  it("rejects malformed imports without guessing", () => {
    expect(parseHomeLayoutJson("{ not json").ok).toBe(false);
    expect(parseHomeLayoutJson("[]").ok).toBe(false);
    expect(parseHomeLayoutJson(JSON.stringify({ widgets: [] })).ok).toBe(false);
    expect(
      parseHomeLayoutJson(
        JSON.stringify({ columns: 3, widgets: [{ id: "unknown" }] }),
      ).ok,
    ).toBe(false);
    expect(
      parseHomeLayoutJson(JSON.stringify({ columns: 3, widgets: "nope" })).ok,
    ).toBe(false);
  });
});
