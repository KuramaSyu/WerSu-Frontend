import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Box, Typography, useTheme } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useHomeLayoutStore } from "../../zustand/useHomeLayoutStore";
import {
  HOME_WIDGET_LABELS,
  clampHomeColumns,
  clampHomeRows,
  isHomePlacementFree,
  type HomeWidgetId,
  type HomeWidgetPlacement,
} from "./homeLayout";

const GRID_GAP = 8;
const CELL_HEIGHT = 56;

interface DragState {
  id: HomeWidgetId;
  mode: "move" | "resize";
  startX: number;
  startY: number;
  original: HomeWidgetPlacement;
  preview: HomeWidgetPlacement;
  valid: boolean;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Visual template-grid editor. Every widget is a named square that can
 * be dragged to another cell position and resized from its bottom-right
 * corner. Invalid (out-of-bounds or overlapping) drops snap back.
 */
export const HomeLayoutGridEditor: React.FC = () => {
  const columns = useHomeLayoutStore((state) => state.columns);
  const rows = useHomeLayoutStore((state) => state.rows);
  const widgets = useHomeLayoutStore((state) => state.widgets);
  const placeWidget = useHomeLayoutStore((state) => state.placeWidget);

  const theme = useTheme();
  const gridRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const updateDrag = (next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  useEffect(() => {
    if (drag === null) {
      return;
    }

    const handleMove = (event: PointerEvent) => {
      const current = dragRef.current;
      const grid = gridRef.current;
      if (!current || !grid) {
        return;
      }
      const rect = grid.getBoundingClientRect();
      const cellWidth =
        (rect.width - GRID_GAP * (columns - 1)) / columns;
      const stepX = cellWidth + GRID_GAP;
      const stepY = CELL_HEIGHT + GRID_GAP;
      const deltaCol = Math.round((event.clientX - current.startX) / stepX);
      const deltaRow = Math.round((event.clientY - current.startY) / stepY);

      let preview: HomeWidgetPlacement;
      if (current.mode === "move") {
        preview = {
          ...current.original,
          col: clamp(
            current.original.col + deltaCol,
            1,
            columns - current.original.span + 1,
          ),
          row: clamp(
            current.original.row + deltaRow,
            1,
            rows - current.original.rowSpan + 1,
          ),
        };
      } else {
        preview = {
          ...current.original,
          span: clamp(
            current.original.span + deltaCol,
            1,
            columns - current.original.col + 1,
          ),
          rowSpan: clamp(
            current.original.rowSpan + deltaRow,
            1,
            rows - current.original.row + 1,
          ),
        };
      }

      const valid = isHomePlacementFree(
        preview,
        widgets,
        columns,
        rows,
        current.id,
      );
      updateDrag({ ...current, preview, valid });
    };

    const handleUp = () => {
      const current = dragRef.current;
      if (current?.valid) {
        placeWidget(current.id, current.preview);
      }
      updateDrag(null);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
    // The listeners read live drag data from dragRef; widgets/columns/rows
    // are fixed for the duration of one drag gesture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag !== null, widgets, columns, rows, placeWidget]);

  const startDrag = (
    event: ReactPointerEvent<HTMLElement>,
    id: HomeWidgetId,
    mode: "move" | "resize",
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const widget = widgets.find((entry) => entry.id === id);
    if (!widget) {
      return;
    }
    const original: HomeWidgetPlacement = {
      col: widget.col,
      row: widget.row,
      span: widget.span,
      rowSpan: widget.rowSpan,
    };
    updateDrag({
      id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      original,
      preview: original,
      valid: true,
    });
  };

  const safeColumns = clampHomeColumns(columns);
  const safeRows = clampHomeRows(rows);

  return (
    <Box
      sx={{
        maxHeight: 420,
        overflowY: "auto",
        overflowX: "hidden",
        borderRadius: 2,
        border: "1px solid",
        borderColor: "divider",
        p: 1,
      }}
    >
      <Box
        ref={gridRef}
        sx={{
          position: "relative",
          display: "grid",
          gridTemplateColumns: `repeat(${safeColumns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${safeRows}, ${CELL_HEIGHT}px)`,
          gap: `${GRID_GAP}px`,
          touchAction: "none",
          userSelect: "none",
        }}
      >
      {Array.from({ length: safeColumns * safeRows }).map((_, index) => {
        const col = (index % safeColumns) + 1;
        const row = Math.floor(index / safeColumns) + 1;
        return (
          <Box
            key={`cell-${col}-${row}`}
            aria-hidden
            sx={{
              gridColumn: col,
              gridRow: row,
              borderRadius: 1.5,
              border: "1px dashed",
              borderColor: "divider",
              opacity: 0.55,
            }}
          />
        );
      })}

      {widgets.map((widget) => {
        const active = drag?.id === widget.id ? drag : null;
        const placement = active ? active.preview : widget;
        const invalid = active ? !active.valid : false;
        const label = HOME_WIDGET_LABELS[widget.id];
        return (
          <Box
            key={widget.id}
            role="button"
            tabIndex={0}
            aria-label={`${label} widget position`}
            onPointerDown={(event) => startDrag(event, widget.id, "move")}
            sx={{
              gridColumn: `${placement.col} / span ${placement.span}`,
              gridRow: `${placement.row} / span ${placement.rowSpan}`,
              zIndex: 1,
              position: "relative",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              p: 1,
              minWidth: 0,
              overflow: "hidden",
              borderRadius: 1.5,
              border: "1px solid",
              borderColor: invalid
                ? "error.main"
                : widget.visible
                  ? "primary.main"
                  : "text.disabled",
              bgcolor: invalid ? alpha("#f44336", 0.18) : "transparent",
              opacity: widget.visible ? 1 : 0.65,
              cursor: active?.mode === "move" ? "grabbing" : "grab",
              transition: active
                ? "none"
                : theme.transitions.create(["grid-column", "grid-row"], {
                    duration: theme.transitions.duration.shorter,
                  }),
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontWeight: 600,
                lineHeight: 1.2,
                color: widget.visible ? "text.primary" : "text.secondary",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                pr: 1.5,
              }}
            >
              {label}
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "text.secondary", fontSize: "0.68rem" }}
            >
              {placement.span}×{placement.rowSpan}
              {widget.visible ? "" : " · hidden"}
            </Typography>
            <Box
              role="separator"
              aria-label={`Resize ${label}`}
              onPointerDown={(event) =>
                startDrag(event, widget.id, "resize")
              }
              sx={{
                position: "absolute",
                right: 0,
                bottom: 0,
                width: 16,
                height: 16,
                cursor: "nwse-resize",
                "&::after": {
                  content: '""',
                  position: "absolute",
                  right: 3,
                  bottom: 3,
                  width: 8,
                  height: 8,
                  borderRight: "2px solid",
                  borderBottom: "2px solid",
                  borderColor: "primary.main",
                  opacity: 0.75,
                },
              }}
            />
          </Box>
        );
      })}
      </Box>
    </Box>
  );
};

export default HomeLayoutGridEditor;
