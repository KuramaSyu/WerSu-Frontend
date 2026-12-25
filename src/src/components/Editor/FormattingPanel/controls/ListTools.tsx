import {
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import FormatIndentIncreaseIcon from "@mui/icons-material/FormatIndentIncrease";
import FormatIndentDecreaseIcon from "@mui/icons-material/FormatIndentDecrease";
import CallMergeIcon from "@mui/icons-material/CallMerge";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import { useEditorState } from "@tiptap/react";
import { useEffect } from "react";
import {
  getListElementMergePreview,
  getListElementMergeState,
  getListElementMoveInfo,
  mergeListItem,
  moveListElement,
} from "../../listElementOperations";
import {
  clearListMergePreview,
  showListMergePreview,
} from "../../editorListMergePreview";
import { MoveDownToggle, MoveUpToggle } from "./listMoveHelpers";
import { TippedToggle } from "./TippedToggle";
import { copyToClipboard, deleteEnclosingNode } from "./toolHelpers";
import type { FormattingContextProps } from "./types";

export const ListTools: React.FC<FormattingContextProps> = ({ editor, disabled }) => {
  const listType = useEditorState({
    editor,
    selector: (ctx) => {
      const e = ctx.editor;
      if (e.isActive("taskList")) return "taskList";
      if (e.isActive("orderedList")) return "orderedList";
      return "bulletList";
    },
  });
  const itemType = listType === "taskList" ? "taskItem" : "listItem";
  const moveInfo = useEditorState({
    editor,
    selector: (ctx) => getListElementMoveInfo(ctx.editor.state),
  });
  const mergeState = useEditorState({
    editor,
    selector: (ctx) => getListElementMergeState(ctx.editor.state),
  });

  // Drop any lingering preview if the panel leaves the list context
  // while the pointer still rests on the merge button.
  useEffect(() => () => clearListMergePreview(editor), [editor]);

  const previewMerge = () => {
    const preview = getListElementMergePreview(editor.state);
    if (preview) showListMergePreview(editor, preview);
  };

  return (
    <ToggleButtonGroup size="small" color="primary">
      {moveInfo && (
        <MoveUpToggle editor={editor} disabled={disabled} info={moveInfo} />
      )}
      {moveInfo && (
        <MoveDownToggle editor={editor} disabled={disabled} info={moveInfo} />
      )}
      {mergeState && (
        <TippedToggle
          title={
            mergeState.direction === "down"
              ? "Merge with next bullet"
              : "Merge with previous bullet"
          }
          ariaLabel="merge with adjacent bullet"
          value="merge"
          disabled={disabled || !mergeState.canMerge}
          onClick={() => mergeListItem(editor, mergeState.direction)}
          onMouseEnter={previewMerge}
          onMouseLeave={() => clearListMergePreview(editor)}
        >
          <CallMergeIcon fontSize="small" />
        </TippedToggle>
      )}
      <TippedToggle
        title="Increase indent"
        ariaLabel="increase indent"
        value="indent"
        disabled={disabled}
        onClick={() => editor.chain().focus().sinkListItem(itemType).run()}
      >
        <FormatIndentIncreaseIcon fontSize="small" />
      </TippedToggle>
      <TippedToggle
        title="Decrease indent"
        ariaLabel="decrease indent"
        value="outdent"
        disabled={disabled}
        onClick={() => editor.chain().focus().liftListItem(itemType).run()}
      >
        <FormatIndentDecreaseIcon fontSize="small" />
      </TippedToggle>
      <TippedToggle
        title="Delete list"
        ariaLabel="delete list"
        value="delete-list"
        disabled={disabled}
        onClick={() => deleteEnclosingNode(editor, listType)}
      >
        <DeleteOutlineIcon fontSize="small" color="error" />
      </TippedToggle>
    </ToggleButtonGroup>
  );
};
