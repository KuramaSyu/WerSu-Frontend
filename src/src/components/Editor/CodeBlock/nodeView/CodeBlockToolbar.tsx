import { Box } from "@mui/material";
import { CopyButton } from "../../../CopyButton";
import { CodeBlockLanguagePicker } from "./CodeBlockLanguagePicker";

export interface CodeBlockToolbarProps {
  isEditable: boolean;
  isSingleLine: boolean;
  language: string;
  code: string;
  onLanguageChange: (value: string | null) => void;
}

export const CodeBlockToolbar = ({
  isEditable,
  isSingleLine,
  language,
  code,
  onLanguageChange,
}: CodeBlockToolbarProps) => (
  <Box
    contentEditable={false}
    data-code-toolbar=""
    data-single-line={isSingleLine ? "" : undefined}
    sx={(theme) => ({
      position: "absolute",
      // For a single line, center the controls on the code row
      // instead of pinning them to the top edge.
      ...(isSingleLine
        ? { top: "50%", transform: "translateY(-50%)" }
        : { top: theme.spacing(0.5) }),
      right: theme.spacing(0.5),
      display: "flex",
      alignItems: "center",
      gap: theme.spacing(0.5),
      backgroundColor: theme.palette.background.default,
      borderRadius: theme.shape.borderRadius,
      padding: theme.spacing(0.25, 0.5),
      backdropFilter: "blur(4px)",
      opacity: 0.6,
      transition: theme.transitions.create("opacity", {
        duration: theme.transitions.duration.standard,
      }),
      "&:hover, &:focus-within": {
        opacity: 1,
      },
    })}
  >
    {isEditable && (
      <CodeBlockLanguagePicker
        language={language}
        onChange={onLanguageChange}
      />
    )}
    <Box sx={{ display: "inline-flex" }}>
      <CopyButton size="small" aria-label="copy code block" text={code} />
    </Box>
  </Box>
);
