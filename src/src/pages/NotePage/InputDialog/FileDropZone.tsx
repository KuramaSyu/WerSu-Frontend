import { Box, Typography } from "@mui/material";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { fileTypeLabel, formatFileSize } from "./fileUtils";

const UploadGlyph: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 16V4" />
    <path d="m7 9 5-5 5 5" />
    <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
  </svg>
);

const FileGlyph: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <path d="M14 2v6h6" />
    <path d="M9 13h6" />
    <path d="M9 17h4" />
  </svg>
);

const ImageGlyph: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="m21 15-4.35-4.35a1 1 0 0 0-1.41 0L5 21" />
  </svg>
);

/** Object URL preview for image selections, guarded for non-browser test envs. */
function useImagePreview(file: File | null): string | null {
  const isImage = Boolean(file && file.type.startsWith("image/"));
  const previewUrl = useMemo(() => {
    if (!file || !isImage) return null;
    if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
      return null;
    }
    try {
      return URL.createObjectURL(file);
    } catch {
      return null;
    }
  }, [file, isImage]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => {
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  return previewUrl;
}

export interface FileDropZoneProps {
  accept?: string;
  dropText: string;
  dropHint: string;
  selected: File | null;
  onSelect: (file: File | null) => void;
}

/**
 * Modern drag-and-drop file picker used by the imperative dialog. Accepts
 * every file type by default (`accept` is optional), shows a preview for
 * images, and renders a compact file summary for anything else.
 */
export const FileDropZone: React.FC<FileDropZoneProps> = ({
  accept,
  dropText,
  dropHint,
  selected,
  onSelect,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const previewUrl = useImagePreview(selected);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    if (file) {
      onSelect(file);
    }
  };

  const isImage = Boolean(selected && selected.type.startsWith("image/"));

  const fileDetails: ReactNode = selected ? (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 0.75,
        width: "100%",
      }}
    >
      {isImage && previewUrl ? (
        <img
          src={previewUrl}
          alt={selected.name}
          style={{
            maxWidth: "100%",
            maxHeight: 160,
            borderRadius: 8,
            objectFit: "contain",
          }}
        />
      ) : (
        <Box
          sx={{
            display: "grid",
            placeItems: "center",
            width: 56,
            height: 56,
            borderRadius: 2,
            color: "primary.main",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.06)"
                : "rgba(25,118,210,0.08)",
          }}
        >
          {isImage ? <ImageGlyph /> : <FileGlyph />}
        </Box>
      )}
      <Typography
        variant="subtitle1"
        data-testid="selected-file-name"
        sx={{
          fontWeight: 600,
          maxWidth: "100%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {selected.name}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {fileTypeLabel(selected)}
        {selected.size > 0 ? ` · ${formatFileSize(selected.size)}` : ""}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Click or drop another file to replace
      </Typography>
    </Box>
  ) : (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 0.75,
      }}
    >
      <Box
        sx={{
          display: "grid",
          placeItems: "center",
          width: 56,
          height: 56,
          borderRadius: "50%",
          color: dragging ? "primary.contrastText" : "primary.main",
          backgroundColor: (theme) =>
            dragging
              ? theme.palette.primary.main
              : theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.06)"
                : "rgba(25,118,210,0.08)",
          transition: (theme) =>
            theme.transitions.create(["background-color", "color"], {
              duration: 180,
            }),
        }}
      >
        <UploadGlyph />
      </Box>
      <Typography variant="h6">{dropText}</Typography>
      <Typography variant="body2" color="text.secondary">
        {dropHint}
      </Typography>
    </Box>
  );

  return (
    <Box
      role="button"
      tabIndex={0}
      aria-label={dropText}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragEnter={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (
          event.currentTarget instanceof Element &&
          event.currentTarget.contains(event.relatedTarget as Node | null)
        ) {
          return;
        }
        setDragging(false);
      }}
      onDrop={handleDrop}
      sx={{
        mt: 1,
        p: 4,
        minHeight: 210,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: "2px dashed",
        borderColor: dragging ? "primary.main" : "divider",
        borderRadius: 3,
        textAlign: "center",
        cursor: "pointer",
        outline: "none",
        backgroundColor: (theme) =>
          dragging
            ? theme.palette.action.hover
            : theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.02)"
              : "rgba(0,0,0,0.015)",
        transition: (theme) =>
          theme.transitions.create(
            ["border-color", "background-color", "box-shadow"],
            { duration: 180 },
          ),
        "&:hover": {
          borderColor: "primary.light",
          backgroundColor: "action.hover",
        },
        "&:focus-visible": {
          borderColor: "primary.main",
          boxShadow: (theme) => `0 0 0 3px ${theme.palette.primary.main}33`,
        },
      }}
    >
      {fileDetails}
      <input
        ref={inputRef}
        hidden
        type="file"
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          if (file) {
            onSelect(file);
          }
          // Allow picking the same file again after a reset.
          event.target.value = "";
        }}
      />
    </Box>
  );
};
