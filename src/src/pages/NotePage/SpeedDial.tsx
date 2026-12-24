// Floating editor actions: read/write FAB (or a read-only badge when
// the view is not writable) and source/rich FAB. Save lives in the
// desktop top bar; leaving write mode delegates to the shared
// leave-write controller (autosave, or prompt when the note is empty).
//
// On mobile the two FABs are not rendered on the canvas; instead they
// register with `useMobileActionsStore` so `MobileBottomBar` shows them
// as compact icon buttons (see `CreateActions` for the same pattern).

import { memo, useCallback, useEffect, useId, useRef } from "react";
import { Box, Stack, Tooltip, Typography } from "@mui/material";
import type { TooltipProps } from "@mui/material";
import CodeIcon from "@mui/icons-material/Code";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import SaveIcon from "@mui/icons-material/Save";
import type { Editor } from "@tiptap/react";
import { M4, MOBILE_BOTTOM_BAR_CLEARANCE } from "../../statics";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import {
  useMobileActionsStore,
  type MobileAction,
} from "../../zustand/useMobileActionsStore";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { useViewConfig } from "../../zustand/useViewConfig";
import { useThemeStore } from "../../zustand/useThemeStore";
import { useActiveNoteStore } from "../../zustand/editorStore";
import { useDraftStore } from "../../zustand/useDraftStore";
import { logRerender } from "./editorRenderLog";
import ArticleIcon from "@mui/icons-material/Article";
import { StateFab, type StateFabState } from "../../components/StateFab";
import { useEditorPreferences } from "../../hooks/useEditorPreferences";
import { useSourceModeToggle } from "./useSourceModeToggle";

export interface InsertSpeedDialProps {
  editor: Editor | null;
  sourceMarkdown: string;
  /** Leaves write mode via the shared autosave / prompt controller. */
  onLeaveWriteMode?: () => void;
}

// States for the read/write toggle. The FAB shows the *current* mode so
// the eye/pencil is never ambiguous, and spells it out on change.
const READ_WRITE_STATES: StateFabState[] = [
  { key: "read", icon: <VisibilityIcon />, text: "Viewing" },
  { key: "edit", icon: <EditIcon />, text: "Editing" },
];

// States for the rich/source toggle.
const SOURCE_STATES: StateFabState[] = [
  { key: "rich", icon: <ArticleIcon />, text: "Rich" },
  { key: "source", icon: <CodeIcon />, text: "Source" },
];

// StateFab changes width when it expands (on hover or on a state change).
// MUI's Tooltip only positions when it opens, so the anchor can keep
// growing after the tooltip has already been placed, leaving it off-centre.
// Re-run Popper's positioning whenever the anchor resizes so the tooltip
// stays centred over the animated FAB.
type PopperResizeArgs = {
  state: { elements: { reference: Element | null } };
  instance: { forceUpdate: () => void };
};

const anchorResizeModifier = {
  name: "anchorResize",
  enabled: true,
  phase: "main" as const,
  fn: () => {},
  effect: ({ state, instance }: PopperResizeArgs) => {
    const reference = state.elements.reference;
    if (!reference || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(() => instance.forceUpdate());
    observer.observe(reference);
    return () => observer.disconnect();
  },
};

const fabTooltipSlotProps: TooltipProps["slotProps"] = {
  popper: {
    popperOptions: {
      modifiers: [anchorResizeModifier],
    },
  },
};

const InsertSpeedDialImpl: React.FC<InsertSpeedDialProps> = ({
  editor,
  sourceMarkdown,
  onLeaveWriteMode,
}) => {
  logRerender("InsertSpeedDial", {
    hasEditor: !!editor,
    sourceLen: sourceMarkdown.length,
  });
  const { theme } = useThemeStore();
  const { editMode, setWrite } = useEditorSettings();
  const { isRich, toggle: handleSourceToggle, label: sourceToggleLabel } =
    useSourceModeToggle();
  const { data: editorPreferences } = useEditorPreferences();
  const showSourceModeFab = editorPreferences.sourceModeFab;
  const readOnly = useViewConfig((s) => s.config.readOnly);
  const { isMobile } = useBreakpoint();
  const noteId = useActiveNoteStore((s) => s.noteId);
  const needsSave = useDraftStore((s) =>
    noteId ? Boolean(s.drafts[noteId]) : false,
  );

  // Read-only badge: replaces the toggle when the share does not
  // grant write. Desktop gets an extended FAB with the "View only"
  // label next to the eye; mobile gets the icon only.
  const readOnlyLabel = "You only have read access";

  // Tooltip/aria for the tap action; the FAB itself shows the current state.
  const readWriteLabel = editMode
    ? needsSave
      ? "Save & switch to view mode"
      : "Switch to view mode"
    : "Switch to write mode";
  const readWriteTooltip = readOnly ? (
    readOnlyLabel
  ) : editMode && needsSave ? (
    <Box
      component="span"
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
    >
      <span>Save</span>
      <SaveIcon fontSize="inherit" />
      <span>&amp; switch to view mode</span>
    </Box>
  ) : (
    readWriteLabel
  );

  const handleReadWriteToggle = useCallback(() => {
    if (!editMode) {
      setWrite(true);
      return;
    }
    if (onLeaveWriteMode) {
      onLeaveWriteMode();
      return;
    }
    setWrite(false);
  }, [editMode, onLeaveWriteMode, setWrite]);

  // ------------------------------------------------------------------
  // Mobile: the FABs move into the bottom bar as compact icon buttons
  // (mirroring `CreateActions`). The handlers live in a ref so the
  // registration effect only re-runs when a visible attribute (mode /
  // icon) changes rather than on every render.
  // ------------------------------------------------------------------
  const ownerId = useId();
  const setActions = useMobileActionsStore((s) => s.setActions);
  const clearActions = useMobileActionsStore((s) => s.clearActions);
  const handlersRef = useRef<{ readWrite: () => void; source: () => void }>({
    readWrite: () => {},
    source: () => {},
  });
  useEffect(() => {
    handlersRef.current = {
      readWrite: handleReadWriteToggle,
      source: handleSourceToggle,
    };
  }, [handleReadWriteToggle, handleSourceToggle]);

  useEffect(() => {
    if (!isMobile) {
      clearActions(ownerId);
      return;
    }
    const readWriteAction: MobileAction = readOnly
      ? {
          id: `${ownerId}-readonly`,
          label: readOnlyLabel,
          icon: <VisibilityIcon />,
          disabled: true,
          onClick: () => {},
        }
      : {
          id: `${ownerId}-readwrite`,
          label: readWriteLabel,
          // Mirror the desktop FAB: show the *current* mode rather
          // than the mode the tap will switch to.
          icon: editMode ? <EditIcon /> : <VisibilityIcon />,
          onClick: () => handlersRef.current.readWrite(),
        };
    const actions: MobileAction[] = [readWriteAction];
    if (showSourceModeFab) {
      actions.push({
        id: `${ownerId}-source`,
        label: sourceToggleLabel,
        icon: isRich ? <CodeIcon /> : <ArticleIcon />,
        onClick: () => handlersRef.current.source(),
      });
    }
    setActions(ownerId, actions);
    return () => clearActions(ownerId);
  }, [
    isMobile,
    ownerId,
    readOnly,
    readOnlyLabel,
    readWriteLabel,
    editMode,
    isRich,
    sourceToggleLabel,
    showSourceModeFab,
    setActions,
    clearActions,
  ]);

  if (isMobile) {
    return null;
  }

  const bottom = isMobile ? `calc(${M4} + ${MOBILE_BOTTOM_BAR_CLEARANCE})` : M4;
  const paperFg = theme.palette.getContrastText(
    theme.palette.background.default,
  );
  const primaryFg = theme.palette.getContrastText(theme.palette.primary.main);
  return (
    <Stack
      direction="row"
      spacing={M4}
      sx={{
        position: "fixed",
        alignItems: "center",
        bottom,
        right: M4,
        zIndex: 1300,
      }}
    >
      <Tooltip
        title={readWriteTooltip}
        arrow
        slotProps={fabTooltipSlotProps}
      >
        {readOnly ? (
          <Box
            role="img"
            aria-label={readOnlyLabel}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 56,
              minWidth: 56,
              paddingInline: isMobile ? undefined : 2,
              borderRadius: isMobile ? "100%" : theme.shape.borderRadius,
              backgroundColor: theme.palette.action.disabled,
              color: primaryFg,
              cursor: "default",
            }}
          >
            <VisibilityIcon
              sx={{ color: primaryFg, mr: isMobile ? undefined : 1 }}
            />
            {!isMobile && (
              <Typography sx={{ color: primaryFg }}>View only</Typography>
            )}
          </Box>
        ) : (
          <StateFab
            states={READ_WRITE_STATES}
            activeKey={editMode ? "edit" : "read"}
            color="primary"
            aria-label={readWriteLabel}
            expandOnHover
            onClick={handleReadWriteToggle}
          />
        )}
      </Tooltip>
      {showSourceModeFab && (
        <Tooltip
          title={sourceToggleLabel}
          arrow
          slotProps={fabTooltipSlotProps}
        >
          <StateFab
            states={SOURCE_STATES}
            activeKey={isRich ? "rich" : "source"}
            aria-label={sourceToggleLabel}
            expandOnHover
            onClick={handleSourceToggle}
            color="inherit"
            sx={{
              backgroundColor: theme.palette.background.paper,
              color: paperFg,
              border: `1px solid ${theme.palette.divider}`,
              boxShadow: "none",
              // Keep the hover fill opaque; `action.hover` is an alpha
              // tint and would let the editor show through the FAB.
              "&:hover": {
                backgroundColor:
                  theme.palette.mode === "dark"
                    ? theme.palette.grey[800]
                    : theme.palette.grey[200],
              },
            }}
          />
        </Tooltip>
      )}
    </Stack>
  );
};

export const InsertSpeedDial = memo(InsertSpeedDialImpl);
