// @vitest-environment jsdom

import "../test/setup";

import { afterEach, describe, expect, it } from "vitest";
import { useHomeLayoutStore } from "./useHomeLayoutStore";
import { DEFAULT_HOME_LAYOUT } from "../pages/Home/homeLayout";

const resetStore = () => {
  useHomeLayoutStore.setState({
    columns: DEFAULT_HOME_LAYOUT.columns,
    rows: DEFAULT_HOME_LAYOUT.rows,
    widgets: DEFAULT_HOME_LAYOUT.widgets.map((widget) => ({ ...widget })),
  });
};

afterEach(resetStore);

describe("useHomeLayoutStore", () => {
  it("starts from the default layout", () => {
    const state = useHomeLayoutStore.getState();
    expect(state.columns).toBe(DEFAULT_HOME_LAYOUT.columns);
    expect(state.rows).toBe(DEFAULT_HOME_LAYOUT.rows);
    expect(state.widgets).toEqual(DEFAULT_HOME_LAYOUT.widgets);
  });

  it("clamps widget rectangles and grid dimensions", () => {
    const store = useHomeLayoutStore.getState();
    store.updateWidget("books", { col: 99, row: 99, span: 99, rowSpan: 99 });
    const books = useHomeLayoutStore
      .getState()
      .widgets.find((w) => w.id === "books");
    expect(books).toBeDefined();
    expect(books?.col).toBeGreaterThanOrEqual(1);
    expect(books?.row).toBeGreaterThanOrEqual(1);
    expect(books?.span).toBeLessThanOrEqual(3);
    expect(books?.rowSpan).toBeLessThanOrEqual(3);

    store.setColumns(1);
    store.setRows(1);
    const state = useHomeLayoutStore.getState();
    expect(state.columns).toBe(1);
    expect(state.rows).toBe(1);
    expect(state.widgets.every((widget) => widget.span === 1)).toBe(true);
    expect(state.widgets.every((widget) => widget.rowSpan === 1)).toBe(true);
    expect(state.widgets.every((widget) => widget.col === 1)).toBe(true);
    expect(state.widgets.every((widget) => widget.row === 1)).toBe(true);

    store.setColumns(42);
    store.setRows(42);
    expect(useHomeLayoutStore.getState().columns).toBe(6);
    expect(useHomeLayoutStore.getState().rows).toBe(16);
  });

  it("places widgets only in free in-bounds cells", () => {
    const store = useHomeLayoutStore.getState();
    // Cell (3,3) is the only free cell in the default layout.
    expect(
      store.placeWidget("favourites", { col: 3, row: 3, span: 1, rowSpan: 1 }),
    ).toBe(true);
    expect(
      useHomeLayoutStore.getState().widgets.find((w) => w.id === "favourites"),
    ).toMatchObject({ col: 3, row: 3, span: 1, rowSpan: 1 });

    // Overlapping notes is rejected and leaves state untouched.
    expect(
      store.placeWidget("favourites", { col: 2, row: 1, span: 1, rowSpan: 1 }),
    ).toBe(false);
    expect(
      useHomeLayoutStore.getState().widgets.find((w) => w.id === "favourites"),
    ).toMatchObject({ col: 3, row: 3 });

    // Out of bounds is rejected.
    expect(
      store.placeWidget("favourites", { col: 3, row: 1, span: 2, rowSpan: 1 }),
    ).toBe(false);
  });

  it("toggles visibility", () => {
    useHomeLayoutStore.getState().toggleWidget("favourites");
    expect(
      useHomeLayoutStore.getState().widgets.find((w) => w.id === "favourites")
        ?.visible,
    ).toBe(false);
  });

  it("round-trips exportJson / importJson", () => {
    const store = useHomeLayoutStore.getState();
    store.setColumns(4);
    store.setRows(3);
    store.updateWidget("books", { col: 3, row: 1, span: 2, rowSpan: 2 });
    store.toggleWidget("favourites");
    store.toggleWidget("notes");
    const expectedBooks = useHomeLayoutStore
      .getState()
      .widgets.find((w) => w.id === "books");
    const exported = store.exportJson();

    store.reset();
    expect(useHomeLayoutStore.getState().columns).toBe(3);
    expect(useHomeLayoutStore.getState().rows).toBe(3);

    const result = useHomeLayoutStore.getState().importJson(exported);
    expect(result).toEqual({ ok: true });
    const state = useHomeLayoutStore.getState();
    expect(state.columns).toBe(4);
    expect(state.widgets.find((w) => w.id === "books")).toMatchObject({
      col: expectedBooks?.col,
      row: expectedBooks?.row,
      span: expectedBooks?.span,
      rowSpan: expectedBooks?.rowSpan,
    });
    expect(state.widgets.find((w) => w.id === "favourites")?.visible).toBe(false);
    expect(state.widgets.find((w) => w.id === "notes")?.visible).toBe(false);
  });

  it("leaves the layout untouched when import fails", () => {
    const before = useHomeLayoutStore.getState().exportJson();
    const result = useHomeLayoutStore.getState().importJson("not json");
    expect(result.ok).toBe(false);
    expect(useHomeLayoutStore.getState().exportJson()).toBe(before);
  });
});
