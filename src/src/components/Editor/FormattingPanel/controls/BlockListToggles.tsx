import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import FormatIndentIncreaseIcon from "@mui/icons-material/FormatIndentIncrease";
import FormatIndentDecreaseIcon from "@mui/icons-material/FormatIndentDecrease";
import {
  canIndentBlockIntoList,
  canOutdentBlockFromList,
  indentBlockIntoList,
  outdentBlockFromList,
  selectionListLevel,
} from "../../blockListOperations";
import { TippedToggle } from "./TippedToggle";


/**
 * Fold a block into the list above it / pull it back out, labelled by the
 * list level it moves between. Shared by code blocks, images and quotes.
 */
export const BlockListToggles: React.FC<{
  editor: Editor;
  disabled: boolean;
  names: ReadonlySet<string>;
  /** Human label, e.g. "code block". */
  label: string;
}> = ({ editor, disabled, names, label }) => {
  const canIndent = useEditorState({
    editor,
    selector: (ctx) => canIndentBlockIntoList(ctx.editor.state, names),
  });
  const canOutdent = useEditorState({
    editor,
    selector: (ctx) => canOutdentBlockFromList(ctx.editor.state, names),
  });
  const level = useEditorState({
    editor,
    selector: (ctx) => selectionListLevel(ctx.editor.state),
  });

  return (
    <>
      {canIndent && (
        <TippedToggle
          title={
            level === 0
              ? `Indent ${label} into list`
              : `Move ${label} from level ${level} to level ${level + 1}`
          }
          ariaLabel={
            level === 0
              ? `indent ${label} into list`
              : `move ${label} from level ${level} to level ${level + 1}`
          }
          value="move-into-list"
          disabled={disabled}
          onClick={() => indentBlockIntoList(editor, names)}
        >
          <FormatIndentIncreaseIcon fontSize="small" color="primary" />
        </TippedToggle>
      )}
      {canOutdent && (
        <TippedToggle
          title={
            level <= 1
              ? `Split ${label} out of list`
              : `Move ${label} from level ${level} to level ${level - 1}`
          }
          ariaLabel={
            level <= 1
              ? `split ${label} out of list`
              : `move ${label} from level ${level} to level ${level - 1}`
          }
          value="move-out-of-list"
          disabled={disabled}
          onClick={() => outdentBlockFromList(editor, names)}
        >
          <FormatIndentDecreaseIcon fontSize="small" color="primary" />
        </TippedToggle>
      )}
    </>
  );
};
