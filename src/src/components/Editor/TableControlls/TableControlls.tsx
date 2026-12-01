import {
  Box,
  Button,
  Fade,
  IconButton,
  Tooltip,
  useTheme,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  NodeViewWrapper,
  NodeViewContent,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
  useEditorState,
} from "@tiptap/react";
import { Table } from "@tiptap/extension-table";
import { TextSelection } from "@tiptap/pm/state";
import { useRef, useState } from "react";
import {
  IconArrowsSort,
  IconPlus as AddIcon,
  IconSortAscending,
  IconSortDescending,
} from "@tabler/icons-react";
import { useEditorMenuStore } from "../../../zustand/editorMenuStore";
import { renderWerSuTable } from "../../../utils/converters/toMarkdown/renderTableToMarkdown";
import { useTableSort } from "./useTableSort";

// Action row + column menu are disabled: the bubble menu now
// owns add/remove/move for rows and columns, so the legacy
// hover toolbars are no longer rendered. The component files
// (TableActionRow, TableColumnMenuHost, TableColumnMenu.hooks)
// are kept around in case we need to wire them back.

export const TableNodeView: React.FC<ReactNodeViewProps> = ({
  editor,
  getPos,
}) => {
  const [isTableHovered, setIsTableHovered] = useState(false);
  const [showAddRowControl, setShowAddRowControl] = useState(false);
  const [showAddColControl, setShowAddColControl] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const theme = useTheme();
  const fadeTransition = theme.transitions.create("opacity", {
    duration: 200,
    easing: theme.transitions.easing.easeInOut,
  });
  const {
    isEditable,
    sort,
    controls: sortControls,
    toggleSort,
  } = useTableSort(editor, wrapperRef);
  const isTextSelectionMenuOpen = useEditorMenuStore(
    (state) => state.isTextSelectionMenuOpen,
  );
  const { hasSelection } = useEditorState({
    editor,
    selector: (ctx) => ({
      hasSelection: !ctx.editor.state.selection.empty,
    }),
  });
  const shouldHideTableControls = hasSelection || isTextSelectionMenuOpen;

  const addColumnAfter = () => {
    const pos = getPos();
    if (pos === undefined) return;

    const node = editor.state.doc.nodeAt(pos);
    if (!node) return;

    const lastRow = node.lastChild;
    if (!lastRow) return;

    const lastCellPos = pos + node.content.size - lastRow.lastChild!.nodeSize;
    const resolvedPos = editor.state.doc.resolve(lastCellPos);

    editor.view.dispatch(
      editor.state.tr.setSelection(TextSelection.near(resolvedPos)),
    );
    editor.chain().focus().addColumnAfter().run();
  };

  const addRowAfter = () => {
    const pos = getPos();
    if (pos === undefined) return;

    const node = editor.state.doc.nodeAt(pos);
    if (!node) return;

    const lastRowPos = pos + node.content.size - node.lastChild!.nodeSize + 1;
    const resolvedPos = editor.state.doc.resolve(lastRowPos);

    editor.view.dispatch(
      editor.state.tr.setSelection(TextSelection.near(resolvedPos)),
    );
    editor.chain().focus().addRowAfter().run();
  };

  const handleTableMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;

    if (target.closest(".table-col-control")) {
      setShowAddColControl(true);
      return;
    }

    if (target.closest(".table-row-control")) {
      setShowAddRowControl(true);
      return;
    }

    const cell = target.closest("td, th") as HTMLTableCellElement | null;
    if (!cell) {
      setShowAddRowControl(false);
      setShowAddColControl(false);
      return;
    }

    const row = cell.parentElement as HTMLTableRowElement | null;
    const rowContainer = row?.parentElement;
    if (!row || !rowContainer) {
      setShowAddRowControl(false);
      setShowAddColControl(false);
      return;
    }

    const rows = Array.from(rowContainer.children).filter(
      (child) => child.tagName.toLowerCase() === "tr",
    ) as HTMLTableRowElement[];

    if (rows.length === 0) {
      setShowAddRowControl(false);
      setShowAddColControl(false);
      return;
    }

    const rowIndex = rows.indexOf(row);
    const isLastRow = rowIndex === rows.length - 1;
    const isLastCol = cell.cellIndex === row.cells.length - 1;

    setShowAddRowControl(isLastRow);
    setShowAddColControl(isLastCol);
  };

  return (
    <NodeViewWrapper
      ref={wrapperRef}
      className="table-nodeview"
      onMouseEnter={() => {
        setIsTableHovered(true);
      }}
      onMouseLeave={() => {
        setIsTableHovered(false);
        setShowAddRowControl(false);
        setShowAddColControl(false);
      }}
      onMouseMove={handleTableMouseMove}
      style={{
        position: "relative",
        marginBottom: "16px",
        overflow: "visible",
      }}
    >
      <Box
        sx={{
          ".table-nodeview:hover & .hoverBox": shouldHideTableControls
            ? {
                opacity: "0 !important",
                pointerEvents: "none !important",
                transition: fadeTransition,
              }
            : {
                opacity: 1,
                zIndex: 10,
                pointerEvents: "auto",
                transition: fadeTransition,
              },
          "& .hoverBox": {
            opacity: shouldHideTableControls ? "0 !important" : 0,
            pointerEvents: shouldHideTableControls ? "none !important" : "none",
            transition: fadeTransition,
          },
        }}
      >
        {/* add column side button */}
        <Fade
          in={isTableHovered && showAddColControl && isEditable}
          easing={theme.transitions.easing.easeInOut}
          timeout={200}
        >
          <Box className="table-col-control">
            <Button
              className="hoverBox"
              size="small"
              onClick={addColumnAfter}
              sx={(theme) => ({
                position: "absolute",
                display: "flex",
                flexDirection: "column",
                top: 0,
                left: "100%",
                width: "24px",
                height: "100% !important",
                zIndex: 10,
                minWidth: "0",
                backgroundColor: alpha(theme.palette.background.paper, 0.5),
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 1,
                "&:hover": {
                  borderRadius: 1,
                  backgroundColor: alpha(theme.palette.background.paper, 0.5),
                },
              })}
            >
              <AddIcon />
            </Button>
          </Box>
        </Fade>

        {/* add row bottom button */}
        <Fade
          in={isTableHovered && showAddRowControl && isEditable}
          easing={theme.transitions.easing.easeInOut}
          timeout={200}
        >
          <Box className="table-row-control">
            <Button
              className="hoverBox"
              size="small"
              onClick={() => addRowAfter()}
              sx={{
                position: "absolute",
                display: "flex",
                flexDirection: "row",
                bottom: -24,
                left: 0,
                width: "100% !important",
                height: "24px !important",
                backgroundColor: alpha(theme.palette.background.paper, 0.5),
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 1,
                "&:hover": {
                  borderRadius: 1,
                  backgroundColor: alpha(theme.palette.background.paper, 0.5),
                },
                flexGrow: 1,
              }}
            >
              <AddIcon />
            </Button>
          </Box>
        </Fade>
      </Box>
      <CssOverrideForImageCellsBox>
        <NodeViewContent />
      </CssOverrideForImageCellsBox>
      {!isEditable && sortControls.length > 0 && (
        <Box
          className="table-sort-controls"
          sx={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 5 }}
        >
          {sortControls.map((control) => {
            const isActive = sort?.columnIndex === control.columnIndex;
            const direction = isActive ? sort.direction : null;
            const SortIcon =
              direction === "asc"
                ? IconSortAscending
                : direction === "desc"
                  ? IconSortDescending
                  : IconArrowsSort;
            const label =
              direction === "asc"
                ? "Sorted ascending. Click to sort descending."
                : direction === "desc"
                  ? "Sorted descending. Click to clear sorting."
                  : "Sort column ascending";

            return (
              <Tooltip key={control.columnIndex} title={label}>
                <IconButton
                  size="small"
                  data-table-sort-button
                  data-column-index={control.columnIndex}
                  data-sort-direction={direction ?? undefined}
                  aria-label={label}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    toggleSort(control.columnIndex);
                  }}
                  sx={(theme) => ({
                    position: "absolute",
                    left: control.left,
                    top: control.top,
                    width: control.width,
                    height: control.height,
                    minWidth: control.width,
                    borderRadius: 1,
                    pointerEvents: isTableHovered ? "auto" : "none",
                    opacity: isTableHovered ? 1 : 0,
                    transition: fadeTransition,
                    color: isActive
                      ? theme.palette.primary.main
                      : theme.palette.text.secondary,
                    backgroundColor: alpha(
                      theme.palette.background.paper,
                      0.88,
                    ),
                    border: `1px solid ${theme.palette.divider}`,
                    boxShadow: theme.shadows[1],
                    "&:hover": {
                      backgroundColor: theme.palette.background.paper,
                      color: theme.palette.primary.main,
                    },
                  })}
                >
                  <SortIcon size={16} />
                </IconButton>
              </Tooltip>
            );
          })}
        </Box>
      )}
    </NodeViewWrapper>
  );
};

export const TableWithControls = Table.extend({
  addNodeView() {
    return ReactNodeViewRenderer(TableNodeView);
  },
  renderMarkdown: (node, h) => {
    return renderWerSuTable(node as never, h as never);
  },
});

export default TableWithControls;

const CssOverrideForImageCellsBox: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return <Box sx={{ "& td img, & th img": { width: "100%" } }}>{children}</Box>;
};
