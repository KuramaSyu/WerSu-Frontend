import { Button, Stack } from "@mui/material";
import type { Editor } from "@tiptap/core";
import { BoldItalicMenu } from "../BubbleMenus/BoldItalicMenu";
import { TableButtonGroup } from "../TableButtonGroup";
import { useEditorEditableState } from "./useEditorEditableState";

export interface EditorBubbleMenuProps {
  editor: Editor;
  isSourceMode: boolean;
  onToggleSourceMode: () => void;
}

export const EditorStaticMenu = ({
  editor,
  isSourceMode,
  onToggleSourceMode,
}: EditorBubbleMenuProps) => {
  const { isEditable, setIsEditable } = useEditorEditableState(editor);

  const toggleReadOnly = () => {
    editor.setEditable(!editor.isEditable);
    setIsEditable(editor.isEditable);
  };

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: "center",
      }}
    >
      <BoldItalicMenu editor={editor} />
      <TableButtonGroup editor={editor} />
      <Button size="small" variant="outlined" onClick={onToggleSourceMode}>
        {isSourceMode ? "Rich" : "Source"}
      </Button>
      <Button size="small" variant="outlined" onClick={toggleReadOnly}>
        {isEditable ? "View" : "Edit"}
      </Button>
    </Stack>
  );
};
