import { Box } from "@mui/material";
import type { Editor } from "@tiptap/core";
import { CodeBlockThemer } from "../CodeBlock";
import { createEditorBoxSx } from "./editorBoxStyles";
import { useEditorBoxTheme } from "./hooks/useEditorBoxTheme";

export const ThemedEditorBox = ({
  children,
  editor,
}: {
  children: React.ReactNode;
  editor: Editor | null;
}) => {
  const { editMode, isMobile, theme, codeBlockTheme } = useEditorBoxTheme();

  return (
    <Box sx={createEditorBoxSx(theme, isMobile, editMode)}>
      <Box data-cb-theme={codeBlockTheme} sx={{ display: "contents" }}>
        <CodeBlockThemer className="tiptap">{children}</CodeBlockThemer>
      </Box>
    </Box>
  );
};
