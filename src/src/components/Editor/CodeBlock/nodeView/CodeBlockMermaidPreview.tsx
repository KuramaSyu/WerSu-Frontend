import type { RefObject } from "react";
import { Box } from "@mui/material";
import type { MermaidTheme } from "../../mermaid/mermaidRenderer";
import { MermaidPreview } from "../../View/MermaidPreview";

export interface CodeBlockMermaidPreviewProps {
  code: string;
  theme: MermaidTheme;
  previewContainerRef: RefObject<HTMLDivElement | null>;
}

export const CodeBlockMermaidPreview = ({
  code,
  theme,
  previewContainerRef,
}: CodeBlockMermaidPreviewProps) => (
  <Box
    ref={previewContainerRef}
    contentEditable={false}
    data-mermaid-preview-container=""
    sx={(theme) => ({
      backgroundColor: theme.palette.background.default,
      mt: 1,
      mb: 2,
      p: 1,
      borderRadius: 2,
      overflowX: "auto",
    })}
  >
    <MermaidPreview code={code} theme={theme} />
  </Box>
);
