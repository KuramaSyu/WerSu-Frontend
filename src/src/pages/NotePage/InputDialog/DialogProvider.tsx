import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import { useState, type PropsWithChildren } from "react";
import { FileDropZone } from "./FileDropZone";
import { DialogContext } from "./useDialog";
import type {
  DialogMode,
  DialogOptions,
  DialogResult,
  OpenDialog,
  Resolver,
} from "./types";


const dialogPaperSx = {
  borderRadius: 4,
  border: "1px solid",
  borderColor: "divider",
  backgroundImage: "none",
  boxShadow: 12,
  overflow: "hidden",
} as const;

const dialogBackdropSx = {
  backdropFilter: "blur(6px)",
  backgroundColor: "rgba(0, 0, 0, 0.5)",
} as const;

/**
 * Mounts the imperative dialog used by `useDialog()`. Wrap any subtree
 * that needs to call `useDialog()` — the provider renders a single
 * `<Dialog />` and resolves a promise per invocation, so multiple
 * consumers in the same tree reuse the same surface.
 */
export function DialogProvider({ children }: PropsWithChildren) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<DialogOptions>({ title: "" });
  const [value, setValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [resolver, setResolver] = useState<Resolver | null>(null);

  const openDialog: OpenDialog = (opts) => {
    setOptions(opts);
    setValue(opts.initialValue ?? "");
    setFile(null);
    setOpen(true);
    return new Promise<DialogResult>((resolve) => {
      setResolver(() => resolve);
    });
  };

  /**
   * closes the dialog and resolves the promise (e.g. returning from await) with result.
   * In case of cancellation, result is null.
   * @param result the value the user entered into the dialog
   */
  const close = (result: DialogResult) => {
    setOpen(false);
    resolver?.(result);
    // clear after microtask so React's batching doesn't drop the resolver
    queueMicrotask(() => setResolver(null));
  };

  const mode: DialogMode = options.mode ?? "text";
  const isFileMode = mode === "file";
  const confirmLabel = options.confirmLabel ?? (isFileMode ? "Upload" : "OK");
  const canConfirm = isFileMode ? file !== null : true;

  return (
    <DialogContext.Provider value={openDialog}>
      {children}
      <Dialog
        open={open}
        onClose={() => close(null)}
        maxWidth="sm"
        fullWidth
        data-testid="input-dialog"
        slotProps={{
          backdrop: { sx: dialogBackdropSx },
          paper: { sx: dialogPaperSx },
        }}
      >
        <DialogTitle sx={{ px: 2.5, py: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 0.25,
                minWidth: 0,
              }}
            >
              <Typography variant="h6" sx={{ lineHeight: 1.3 }}>
                {options.title}
              </Typography>
              {options.subtitle && (
                <Typography variant="body2" color="text.secondary">
                  {options.subtitle}
                </Typography>
              )}
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, py: 2.5 }}>
          {isFileMode ? (
            <FileDropZone
              accept={options.accept}
              dropText={options.dropText ?? "Drag a file here"}
              dropHint={options.dropHint ?? "or click to browse"}
              selected={file}
              onSelect={setFile}
            />
          ) : (
            <TextField
              autoFocus
              fullWidth
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={options.placeholder}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  close(value);
                }
              }}
              slotProps={{
                htmlInput: { "data-testid": "input-dialog-textfield" },
              }}
              sx={{ mt: 1 }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.75 }}>
          <Button onClick={() => close(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!canConfirm}
            onClick={() => close(isFileMode ? file : value)}
            data-testid="input-dialog-confirm"
          >
            {confirmLabel}
          </Button>
        </DialogActions>
      </Dialog>
    </DialogContext.Provider>
  );
}
