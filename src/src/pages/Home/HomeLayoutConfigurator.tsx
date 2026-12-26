import { useMemo, useState, type ChangeEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Divider,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { useHomeLayoutStore } from "../../zustand/useHomeLayoutStore";
import { copyToClipboard } from "../../zustand/InfoStore";
import {
  HOME_DEVICES,
  HOME_DEVICE_LABELS,
  HOME_WIDGET_DESCRIPTIONS,
  HOME_WIDGET_LABELS,
  MAX_HOME_GRID_COLUMNS,
  MAX_HOME_GRID_ROWS,
  MIN_HOME_GRID_COLUMNS,
  MIN_HOME_GRID_ROWS,
} from "./homeLayout";
import { exportHomeLayoutJson } from "./homeLayoutSerialization";
import { SettingsGroup, SettingsRow } from "../Settings/SettingsRow";
import { ConfirmationModal } from "../Settings/ConfirmationModal";
import { HomeLayoutGridEditor } from "./HomeLayoutGridEditor";

const COLUMN_OPTIONS = Array.from(
  { length: MAX_HOME_GRID_COLUMNS - MIN_HOME_GRID_COLUMNS + 1 },
  (_, index) => MIN_HOME_GRID_COLUMNS + index,
);

const ROW_OPTIONS = Array.from(
  { length: MAX_HOME_GRID_ROWS - MIN_HOME_GRID_ROWS + 1 },
  (_, index) => MIN_HOME_GRID_ROWS + index,
);

interface Feedback {
  severity: "success" | "error";
  message: string;
}

/**
 * Controls the Home template grid: grid dimensions, interactive
 * drag/resize layout editor, per-widget visibility/device targeting and
 * JSON export/import. Shared by the Home "Customize" modal and
 * Settings > Personalize.
 */
export const HomeLayoutConfigurator: React.FC = () => {
  const columns = useHomeLayoutStore((state) => state.columns);
  const rows = useHomeLayoutStore((state) => state.rows);
  const widgets = useHomeLayoutStore((state) => state.widgets);
  const setColumns = useHomeLayoutStore((state) => state.setColumns);
  const setRows = useHomeLayoutStore((state) => state.setRows);
  const updateWidget = useHomeLayoutStore((state) => state.updateWidget);
  const toggleWidget = useHomeLayoutStore((state) => state.toggleWidget);
  const importJson = useHomeLayoutStore((state) => state.importJson);
  const reset = useHomeLayoutStore((state) => state.reset);

  const [importText, setImportText] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const exportedJson = useMemo(
    () => exportHomeLayoutJson({ columns, rows, widgets }),
    [columns, rows, widgets],
  );

  const handleCopy = async () => {
    const ok = await copyToClipboard(exportedJson);
    setCopyFeedback(ok ? "Copied" : "Copy failed");
  };

  const handleDownload = () => {
    const blob = new Blob([exportedJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "home-layout.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const applyImport = (text: string) => {
    const result = importJson(text);
    if (result.ok) {
      setImportText("");
      setFeedback({ severity: "success", message: "Home layout imported." });
    } else {
      setFeedback({ severity: "error", message: result.error });
    }
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    const text = await file.text();
    applyImport(text);
  };

  return (
    <Stack spacing={2}>
      <SettingsGroup
        title="Template grid"
        description="Widgets are rectangles placed on a template grid. Drag a named square to move it, or drag its bottom-right corner to resize it. Layout is saved on this device — use JSON export/import to move it to another device."
      >
        <SettingsRow
          title="Grid columns"
          description="Total number of columns. Reducing this clamps widgets so they still fit."
          control={
            <TextField
              select
              size="small"
              label="Columns"
              value={columns}
              onChange={(event) => setColumns(Number(event.target.value))}
              sx={{ minWidth: 130 }}
            >
              {COLUMN_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {option} {option === 1 ? "column" : "columns"}
                </MenuItem>
              ))}
            </TextField>
          }
        />
        <Divider flexItem />
        <SettingsRow
          title="Grid rows"
          description="Total number of rows in the template grid."
          control={
            <TextField
              select
              size="small"
              label="Rows"
              value={rows}
              onChange={(event) => setRows(Number(event.target.value))}
              sx={{ minWidth: 130 }}
            >
              {ROW_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {option} {option === 1 ? "row" : "rows"}
                </MenuItem>
              ))}
            </TextField>
          }
        />
        <Divider flexItem />
        <Box sx={{ py: 1.75 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            Layout template
          </Typography>
          <HomeLayoutGridEditor />
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 1 }}
          >
            Overlapping placements are rejected and snap back. Hidden widgets
            stay on the template as dashed squares so they can be positioned
            before showing them again.
          </Typography>
        </Box>
      </SettingsGroup>

      <SettingsGroup
        title="Widgets"
        description="Show or hide each widget and choose the first device class that renders it."
      >
        {widgets.map((widget) => {
          const label = HOME_WIDGET_LABELS[widget.id];
          return (
            <Box
              key={widget.id}
              sx={{
                py: 1.75,
                display: "flex",
                flexDirection: "column",
                gap: 1,
              }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Switch
                  size="small"
                  checked={widget.visible}
                  onChange={() => toggleWidget(widget.id)}
                  slotProps={{
                    input: { "aria-label": `Show ${label}` },
                  }}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    component="h4"
                    variant="subtitle1"
                    sx={{
                      fontSize: "0.9875rem",
                      fontWeight: 600,
                      lineHeight: 1.4,
                      color: widget.visible ? "text.primary" : "text.secondary",
                    }}
                  >
                    {label}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ lineHeight: 1.5 }}
                  >
                    {HOME_WIDGET_DESCRIPTIONS[widget.id]}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {widget.visible
                      ? `Columns ${widget.col}–${widget.col + widget.span - 1}, rows ${widget.row}–${widget.row + widget.rowSpan - 1}`
                      : "Hidden"}
                  </Typography>
                </Box>
              </Stack>

              <Stack
                direction="row"
                spacing={1.5}
                sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}
              >
                <TextField
                  select
                  size="small"
                  label="Show from"
                  value={widget.minDevice}
                  disabled={!widget.visible}
                  onChange={(event) =>
                    updateWidget(widget.id, {
                      minDevice: event.target
                        .value as (typeof HOME_DEVICES)[number],
                    })
                  }
                  sx={{ width: 150 }}
                >
                  {HOME_DEVICES.map((option) => (
                    <MenuItem key={option} value={option}>
                      {HOME_DEVICE_LABELS[option]}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
            </Box>
          );
        })}
      </SettingsGroup>

      <SettingsGroup
        title="Export / import"
        description="Layout JSON includes the grid dimensions and every widget's column, row, width, height, visibility and minimum device. Import validates and clamps values before applying them."
      >
        <Stack spacing={1.5} sx={{ py: 1.75 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{ alignItems: { xs: "stretch", sm: "center" } }}
          >
            <Typography variant="subtitle2" sx={{ flex: 1 }}>
              Current layout JSON
            </Typography>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ContentCopyIcon fontSize="small" />}
              onClick={() => void handleCopy()}
            >
              {copyFeedback ?? "Copy JSON"}
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<DownloadIcon fontSize="small" />}
              onClick={handleDownload}
            >
              Download
            </Button>
          </Stack>
          <TextField
            multiline
            minRows={7}
            value={exportedJson}
            slotProps={{ input: { readOnly: true } }}
            fullWidth
            sx={{ "& .MuiInputBase-input": { fontFamily: "monospace" } }}
          />
        </Stack>

        <Divider flexItem />

        <Stack spacing={1.5} sx={{ py: 1.75 }}>
          <Typography variant="subtitle2">Import layout JSON</Typography>
          <TextField
            multiline
            minRows={5}
            placeholder="Paste a previously exported home-layout.json here…"
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
            fullWidth
            sx={{ "& .MuiInputBase-input": { fontFamily: "monospace" } }}
          />
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{ alignItems: { xs: "stretch", sm: "center" } }}
          >
            <Button
              size="small"
              variant="contained"
              disabled={importText.trim() === ""}
              onClick={() => applyImport(importText)}
            >
              Import pasted JSON
            </Button>
            <Button
              size="small"
              variant="outlined"
              component="label"
              startIcon={<UploadFileIcon fontSize="small" />}
            >
              Import file
              <input
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(event) => void handleFile(event)}
              />
            </Button>
            <Box sx={{ flex: 1 }} />
            <Button
              size="small"
              color="warning"
              startIcon={<RestartAltIcon fontSize="small" />}
              onClick={() => setResetOpen(true)}
            >
              Reset to defaults
            </Button>
          </Stack>
          {feedback !== null && (
            <Alert severity={feedback.severity}>{feedback.message}</Alert>
          )}
        </Stack>
      </SettingsGroup>

      <ConfirmationModal
        title="Reset Home layout?"
        message="This restores the default grid dimensions, widget positions, sizes and visibility."
        confirmLabel="Reset"
        cancelLabel="Cancel"
        open={resetOpen}
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          reset();
          setResetOpen(false);
          setFeedback({ severity: "success", message: "Home layout reset." });
        }}
      />
    </Stack>
  );
};

export default HomeLayoutConfigurator;
