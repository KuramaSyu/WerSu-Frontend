import { ToggleButtonGroup, Typography } from "@mui/material";
import LockIcon from "@mui/icons-material/Lock";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import { useEditorState } from "@tiptap/react";
import { useImageResizeStore } from "../../../../zustand/useImageResizeStore";
import { defaultImageResizeStrategy } from "../../imageResizeStrategy";
import {
  applyImageWidth,
  deleteSelectedImage,
  getSelectedImage,
} from "../../imageSelection";
import { getListElementMoveInfo } from "../../listElementOperations";
import { IMAGE_NAMES } from "./constants";
import { BlockListToggles } from "./BlockListToggles";
import { MoveDownToggle, MoveUpToggle } from "./listMoveHelpers";
import { TippedToggle } from "./TippedToggle";
import type { FormattingContextProps } from "./types";

export const ImageTools: React.FC<FormattingContextProps> = ({
  editor,
  disabled,
}) => {
  const locked = useImageResizeStore((state) => state.locked);
  const toggleLocked = useImageResizeStore((state) => state.toggleLocked);

  const style = useEditorState({
    editor,
    selector: (ctx) =>
      (getSelectedImage(ctx.editor)?.attrs.style as string | null) ?? null,
  });
  // Move controls are offered only when the selected image sits inside a
  // list item; the level lets the tooltip read "within level 2".
  const moveInfo = useEditorState({
    editor,
    selector: (ctx) => getListElementMoveInfo(ctx.editor.state),
  });

  const currentWidth = defaultImageResizeStrategy.parse(style).width;
  const activeQuick =
    defaultImageResizeStrategy.quickSizes.find(
      (quick) =>
        currentWidth?.unit === quick.width.unit &&
        currentWidth?.value === quick.width.value,
    )?.label ?? null;

  return (
    <>
      <ToggleButtonGroup size="small" color="primary">
        <TippedToggle
          title={locked ? "Aspect ratio locked" : "Aspect ratio unlocked"}
          ariaLabel="toggle aspect ratio lock"
          value="lock"
          selected={locked}
          disabled={disabled}
          onClick={toggleLocked}
        >
          {locked ? (
            <LockIcon fontSize="small" />
          ) : (
            <LockOpenIcon fontSize="small" />
          )}
        </TippedToggle>
        {moveInfo && (
          <MoveUpToggle editor={editor} disabled={disabled} info={moveInfo} />
        )}
        {moveInfo && (
          <MoveDownToggle editor={editor} disabled={disabled} info={moveInfo} />
        )}
        <BlockListToggles
          editor={editor}
          disabled={disabled}
          names={IMAGE_NAMES}
          label="image"
        />
        <TippedToggle
          title="Delete image"
          ariaLabel="delete image"
          value="delete"
          disabled={disabled}
          onClick={() => deleteSelectedImage(editor)}
        >
          <DeleteOutlineIcon fontSize="small" color="error" />
        </TippedToggle>
      </ToggleButtonGroup>

      <ToggleButtonGroup
        size="small"
        color="primary"
        exclusive
        value={activeQuick}
      >
        {defaultImageResizeStrategy.quickSizes.map((quick) => (
          <TippedToggle
            key={quick.label}
            title={`Set width to ${quick.label}`}
            ariaLabel={`width ${quick.label}`}
            value={quick.label}
            disabled={disabled}
            onClick={() => applyImageWidth(editor, quick.width)}
          >
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {quick.label}
            </Typography>
          </TippedToggle>
        ))}
      </ToggleButtonGroup>
    </>
  );
};
