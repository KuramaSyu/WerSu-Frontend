import type { Editor } from "@tiptap/core";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import { moveListElement, type ListElementMoveInfo } from "../../listElementOperations";
import { TippedToggle } from "./TippedToggle";

/** Level-aware title for a move: within a level, or lifting to one above. */
function moveTitle(
  direction: "up" | "down",
  info: ListElementMoveInfo,
): string {
  const crosses =
    direction === "up" ? info.upCrossesLevel : info.downCrossesLevel;
  return crosses
    ? `Move ${direction} to level ${info.level - 1}`
    : `Move ${direction} within level ${info.level}`;
}

// Move-up / move-down toggles for an element inside a list. Rendered as
// plain children so they live in the same ToggleButtonGroup as the rest
// of a context's actions.
export const MoveUpToggle: React.FC<{
  editor: Editor;
  disabled: boolean;
  info: ListElementMoveInfo;
}> = ({ editor, disabled, info }) => (
  <TippedToggle
    title={moveTitle("up", info)}
    ariaLabel={moveTitle("up", info)}
    value="move-up"
    disabled={disabled || !info.canMoveUp}
    onClick={() => moveListElement(editor, -1)}
  >
    <ArrowUpwardIcon fontSize="small" />
  </TippedToggle>
);

export const MoveDownToggle: React.FC<{
  editor: Editor;
  disabled: boolean;
  info: ListElementMoveInfo;
}> = ({ editor, disabled, info }) => (
  <TippedToggle
    title={moveTitle("down", info)}
    ariaLabel={moveTitle("down", info)}
    value="move-down"
    disabled={disabled || !info.canMoveDown}
    onClick={() => moveListElement(editor, 1)}
  >
    <ArrowDownwardIcon fontSize="small" />
  </TippedToggle>
);
