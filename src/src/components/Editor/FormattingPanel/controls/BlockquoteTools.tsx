import { ToggleButtonGroup, Typography } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import UnfoldLessIcon from "@mui/icons-material/UnfoldLess";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import { useEditorState } from "@tiptap/react";
import { getListElementMoveInfo } from "../../listElementOperations";
import {
  DEFAULT_CALLOUT_VARIANT,
  labelForCalloutVariant,
  normalizeCalloutFold,
  normalizeCalloutKind,
  normalizeCalloutVariant,
  type CalloutKind,
} from "../../CustomBlockquote";
import { BLOCKQUOTE_NAMES, CALLOUT_UI_KINDS } from "./constants";
import { BlockListToggles } from "./BlockListToggles";
import { MoveDownToggle, MoveUpToggle } from "./listMoveHelpers";
import { TippedToggle } from "./TippedToggle";
import { deleteEnclosingNode } from "./toolHelpers";
import type { FormattingContextProps } from "./types";

export const BlockquoteTools: React.FC<FormattingContextProps> = ({
  editor,
  disabled,
}) => {
  const moveInfo = useEditorState({
    editor,
    selector: (ctx) => getListElementMoveInfo(ctx.editor.state),
  });
  const attrs = useEditorState({
    editor,
    selector: (ctx) => ctx.editor.getAttributes("blockquote"),
  });
  const activeKind = normalizeCalloutKind(attrs?.callout);
  const fold = normalizeCalloutFold(attrs?.calloutFold);
  const variant = normalizeCalloutVariant(attrs?.calloutVariant);

  const selectKind = (kind: CalloutKind) => {
    const removing = activeKind === kind;
    // Keep the note's dialect when it can represent the new kind. A plain
    // quote (or a GitHub alert with no matching label) starts/falls back to
    // the editor's default Obsidian form.
    const variantLabel = removing
      ? null
      : labelForCalloutVariant(variant, kind);
    const nextVariant = removing
      ? DEFAULT_CALLOUT_VARIANT
      : activeKind && variantLabel
        ? variant
        : DEFAULT_CALLOUT_VARIANT;

    editor
      .chain()
      .focus()
      .updateAttributes("blockquote", {
        callout: removing ? null : kind,
        calloutTitle: removing ? "" : (attrs?.calloutTitle as string) || "",
        calloutFold: removing ? "none" : fold,
        calloutVariant: nextVariant,
        calloutLabel: removing ? "" : variantLabel || kind,
      })
      .run();
  };

  const cycleFold = () => {
    const nextFold =
      fold === "none" ? "closed" : fold === "closed" ? "open" : "none";
    // Only Obsidian supports folding. Turning it on converts the other
    // dialects; removing it leaves an already-Obsidian callout alone.
    const convertToObsidian =
      nextFold !== "none" && variant !== "obsidian";
    editor
      .chain()
      .focus()
      .updateAttributes("blockquote", {
        calloutFold: nextFold,
        ...(convertToObsidian && activeKind
          ? {
              calloutVariant: "obsidian",
              calloutLabel: activeKind,
            }
          : {}),
      })
      .run();
  };

  return (
    <ToggleButtonGroup size="small" color="primary">
      {moveInfo && (
        <MoveUpToggle editor={editor} disabled={disabled} info={moveInfo} />
      )}
      {moveInfo && (
        <MoveDownToggle editor={editor} disabled={disabled} info={moveInfo} />
      )}
      {CALLOUT_UI_KINDS.map(({ kind, label, Icon }) => (
        <TippedToggle
          key={kind}
          title={activeKind === kind ? `Remove ${label.toLowerCase()}` : label}
          ariaLabel={label}
          value={`callout-${kind}`}
          selected={activeKind === kind}
          disabled={disabled}
          onClick={() => selectKind(kind)}
        >
          <Icon fontSize="small" />
        </TippedToggle>
      ))}
      {activeKind && (
        <TippedToggle
          title={
            fold === "none"
              ? "Make callout collapsible"
              : fold === "closed"
                ? "Expand callout by default"
                : "Remove callout folding"
          }
          ariaLabel="toggle callout folding"
          value="callout-fold"
          selected={fold !== "none"}
          disabled={disabled}
          onClick={cycleFold}
        >
          {fold === "closed" ? (
            <UnfoldMoreIcon fontSize="small" />
          ) : (
            <UnfoldLessIcon fontSize="small" />
          )}
        </TippedToggle>
      )}
      <BlockListToggles
        editor={editor}
        disabled={disabled}
        names={BLOCKQUOTE_NAMES}
        label="quote"
      />
      <TippedToggle
        title="Remove quote"
        ariaLabel="remove blockquote"
        value="delete-quote"
        disabled={disabled}
        onClick={() => deleteEnclosingNode(editor, "blockquote")}
      >
        <DeleteOutlineIcon fontSize="small" color="error" />
      </TippedToggle>
    </ToggleButtonGroup>
  );
};
