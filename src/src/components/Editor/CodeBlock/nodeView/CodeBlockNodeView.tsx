import { createElement, memo, useMemo, useRef } from "react";
import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  NodeViewContent,
  NodeViewWrapper,
  type NodeViewProps,
} from "@tiptap/react";
import { isMermaidLanguage } from "../../mermaid/mermaidBlock";
import { useEditorEditable } from "../hooks/useEditorEditable";
import { useLineRowCounts } from "../hooks/useLineRowCounts";
import { useMermaidPreviewResizeSync } from "../hooks/useMermaidPreviewResizeSync";
import { CodeBlockLineNumbers } from "./CodeBlockLineNumbers";
import { CodeBlockMermaidPreview } from "./CodeBlockMermaidPreview";
import { CodeBlockToolbar } from "./CodeBlockToolbar";
import {
  CODE_FONT_FAMILY,
  CODE_FONT_SIZE,
  CODE_LINE_HEIGHT,
} from "./constants";

// `NodeViewContent` is a generic *function*, not a generic component, so
// `<NodeViewContent<"pre" />` and `<NodeViewContent as="pre" />` both
// fall back to the default host tag of "div" at runtime. Use `createElement`
// to bypass JSX's type-parameter inference and pass `as="pre"` explicitly so
// the rendered element is actually a `<pre>`.
const PreContent: React.FC = () =>
  createElement(NodeViewContent, { as: "pre" as const });

/**
 * Code-block node view: adds a top-right toolbar with a language
 * picker and copy button. Toolbar is `contentEditable={false}` so
 * clicks don't move the caret into the controls.
 *
 * A code block whose language is "mermaid" additionally renders a live
 * diagram preview *below* the source (see `MermaidPreview`). The preview
 * must not sit above the caret: it is rendered asynchronously, and a
 * height change above an active selection makes browsers (Firefox in
 * particular) keep painting the caret at its previous screen position.
 * Below the source, the code being edited never moves.
 *
 * The source row stays mounted so the block is still editable; in
 * read-only mode it is only hidden, never unmounted, for the same reason.
 */
export const CodeBlockNodeView: React.FC<NodeViewProps> = memo(
  ({ node, updateAttributes, editor }) => {
    const language: string = node.attrs.language ?? "plaintext";
    const code = useMemo(() => node.textContent, [node]);
    const lines = useMemo(() => code.split("\n"), [code]);
    const isSingleLine = lines.length <= 1;
    const isMermaid = isMermaidLanguage(language);
    const muiTheme = useTheme();
    // Mermaid has its own theme scale; map the app's palette mode onto the
    // nearest mermaid variant so the diagram never sits on a clashing
    // background.
    const previewTheme = muiTheme.palette.mode === "dark" ? "dark" : "default";
    const isEditable = useEditorEditable(editor);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const previewContainerRef = useRef<HTMLDivElement | null>(null);
    const lineRowCounts = useLineRowCounts(lines, isEditable, containerRef);

    useMermaidPreviewResizeSync(editor, isMermaid, previewContainerRef);

    const handleLanguageChange = (value: string | null) => {
      updateAttributes({ language: value || null });
    };

    return (
      <NodeViewWrapper
        as="div"
        style={{ position: "relative" }}
        data-code-block=""
        data-language={language}
      >
        <Box
          ref={containerRef}
          sx={{
            backgroundColor: (theme) => theme.palette.background.default,
            p: 1,
            // Extra breathing room below the code block. A diagram follows
            // immediately below, so it only needs a small gap.
            mb: isMermaid ? 1 : 2,
            borderRadius: 2,
            // Anchor the absolute toolbar (language picker / copy button) to
            // this row instead of the node wrapper.
            position: "relative",
            // A read-only diagram's source is noise next to the rendered
            // picture, so hide the row - but keep it mounted (hidden via
            // `display`, not unmounted) so view/collaboration state and the
            // node's contentDOM are untouched.
            display: isMermaid && !isEditable ? "none" : "flex",
            alignItems: "flex-start",
            // Guarantee the code and the gutter share a baseline grid.
            "& pre": {
              flex: 1,
              minWidth: 0,
              m: 0,
              overflowX: "auto",
              fontFamily: CODE_FONT_FAMILY,
              fontSize: CODE_FONT_SIZE,
              lineHeight: CODE_LINE_HEIGHT,
              // Leave Tiptap's inline `white-space: pre-wrap` in place so
              // long lines keep wrapping exactly as they did before.
            },
          }}
        >
          {!isEditable && (
            <CodeBlockLineNumbers
              lines={lines}
              lineRowCounts={lineRowCounts}
            />
          )}
          <PreContent />
          <CodeBlockToolbar
            isEditable={isEditable}
            isSingleLine={isSingleLine}
            language={language}
            code={code}
            onLanguageChange={handleLanguageChange}
          />
        </Box>
        {isMermaid && (
          <CodeBlockMermaidPreview
            code={code}
            theme={previewTheme}
            previewContainerRef={previewContainerRef}
          />
        )}
      </NodeViewWrapper>
    );
  },
);

CodeBlockNodeView.displayName = "CodeBlockNodeView";
