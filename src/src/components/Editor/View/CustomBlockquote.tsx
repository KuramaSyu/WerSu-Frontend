import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { useEffect, useState, type KeyboardEvent } from "react";
import {
  CALLOUT_LABELS,
  CustomBlockquote as BaseCustomBlockquote,
  normalizeCalloutFold,
  normalizeCalloutKind,
} from "../CustomBlockquote";

/**
 * Live-editor callout header. The body stays a real ProseMirror content
 * hole (`NodeViewContent`); only the title/toggle chrome is React-owned.
 */
function CalloutNodeView({
  node,
  editor,
  selected,
  updateAttributes,
}: NodeViewProps) {
  const kind = normalizeCalloutKind(node.attrs.callout);
  const fold = normalizeCalloutFold(node.attrs.calloutFold);
  const title = String(node.attrs.calloutTitle ?? "");
  const [draftTitle, setDraftTitle] = useState(title);

  useEffect(() => {
    // Keep the editable draft in sync when another collaborator or the
    // attributes update change the stored title.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraftTitle(title);
  }, [title]);

  if (!kind) {
    return (
      <NodeViewWrapper
        as="blockquote"
        className={selected ? "is-selected" : undefined}
      >
        <NodeViewContent />
      </NodeViewWrapper>
    );
  }

  const collapsed = fold === "closed";

  const commitTitle = () => {
    const next = draftTitle.replace(/\s*\r?\n\s*/g, " ").trim();
    if (next !== title) {
      updateAttributes({ calloutTitle: next });
    }
    if (next !== draftTitle) {
      setDraftTitle(next);
    }
  };

  const onTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setDraftTitle(title);
      event.currentTarget.blur();
    }
  };

  const toggleFold = () => {
    // The toggle prevents mousedown so the title input keeps focus; commit
    // the draft here instead of relying on a blur that never happens.
    const nextTitle = draftTitle.replace(/\s*\r?\n\s*/g, " ").trim();
    updateAttributes({
      calloutFold: collapsed ? "open" : "closed",
      ...(nextTitle !== title ? { calloutTitle: nextTitle } : {}),
    });
    if (nextTitle !== draftTitle) {
      setDraftTitle(nextTitle);
    }
  };

  return (
    <NodeViewWrapper
      as="blockquote"
      data-callout={kind}
      data-callout-fold={fold}
      className={[
        collapsed ? "is-collapsed" : "",
        selected ? "is-selected" : "",
      ]
        .filter(Boolean)
        .join(" ") || undefined}
    >
      <div className="callout-header" contentEditable={false}>
        <span className="callout-icon" aria-hidden="true" />
        <input
          className="callout-title"
          value={draftTitle}
          placeholder={CALLOUT_LABELS[kind]}
          aria-label={`${CALLOUT_LABELS[kind]} callout title`}
          spellCheck={false}
          onChange={(event) => setDraftTitle(event.target.value)}
          onBlur={commitTitle}
          onKeyDown={onTitleKeyDown}
        />
        {fold !== "none" && (
          <button
            type="button"
            className="callout-toggle"
            aria-label={collapsed ? "Expand callout" : "Collapse callout"}
            title={collapsed ? "Expand callout" : "Collapse callout"}
            onMouseDown={(event) => event.preventDefault()}
            onClick={toggleFold}
          >
            <ExpandMoreIcon fontSize="small" />
          </button>
        )}
      </div>
      <NodeViewContent className="callout-body" />
      {!editor.isEditable && collapsed && (
        <span className="callout-collapsed-hint">Collapsed callout</span>
      )}
    </NodeViewWrapper>
  );
}

/** Live-editor blockquote with Obsidian callout chrome. */
export const CustomBlockquote = BaseCustomBlockquote.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CalloutNodeView);
  },
});

export default CustomBlockquote;
