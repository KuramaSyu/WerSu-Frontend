import {
  SpeedDial,
  SpeedDialAction,
  SpeedDialIcon,
} from "@mui/material";
import ShareIcon from "@mui/icons-material/Share";
import SaveIcon from "@mui/icons-material/Save";
import CloudDoneIcon from "@mui/icons-material/CloudDone";
import CloudSyncIcon from "@mui/icons-material/CloudSync";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import CloseIcon from "@mui/icons-material/Close";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import DeleteIcon from "@mui/icons-material/Delete";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import SpellcheckIcon from "@mui/icons-material/Spellcheck";
import WidthNormalIcon from "@mui/icons-material/WidthNormal";
import WidthWideIcon from "@mui/icons-material/WidthWide";
import WidthFullIcon from "@mui/icons-material/WidthFull";
import CodeIcon from "@mui/icons-material/Code";
import ArticleIcon from "@mui/icons-material/Article";
import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { M2, M3 } from "../../../statics";
import { useActiveNoteStore } from "../../../zustand/editorStore";
import useInfoStore, {
  SnackbarUpdateImpl,
  copyToClipboard,
} from "../../../zustand/InfoStore";
import { useViewConfig } from "../../../zustand/useViewConfig";
import { useDeleteNote } from "../../../api/queries/useNoteQueries";
import { useEditorSettings } from "../../../zustand/useEditorSettings";
import { useThemeStore } from "../../../zustand/useThemeStore";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { useHeaderImageModalStore } from "../../../zustand/useHeaderImageModalStore";
import { useEditorPreferences } from "../../../hooks/useEditorPreferences";
import { usePublicRouteReady } from "../../../hooks/usePublicRouteReady";
import { useSourceModeToggle } from "../useSourceModeToggle";
import type { NoteWidthMode } from "../../../api/models/ViewConfig";
import { getNoteActionVisibility } from "./noteActionVisibility";
import { useNoteWidthMode } from "./useNoteWidthMode";
import { ShareDialog } from "../ShareDialog";
import { ConfirmationModal } from "../../Settings/ConfirmationModal";
import { PermissionEditor } from "../../../components/Permissions/PermissionEditor";
import { SpellcheckDialog } from "../../../components/Editor/SpellcheckDialog";

const WIDTH_MODE_ICONS: Record<NoteWidthMode, typeof WidthNormalIcon> = {
  normal: WidthNormalIcon,
  wide: WidthWideIcon,
  full: WidthFullIcon,
};

interface DialAction {
  key: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

/**
 * Top-right speed dial on the note content editor.
 *
 * Mirrors the note action buttons rendered in the left rail next to the
 * user avatar (`NoteActionsToolbarInner`): save, share, width preset,
 * header image, copy as Markdown, spellcheck, permissions and delete.
 * Extends vertically downwards from the top-right corner of the editor
 * card so every action is reachable from the note itself.
 */
export interface NoteActionsSpeedDialProps {
  /** Top offset in px, computed by the editor to centre on the title line. */
  top?: number;
}

export const NoteActionsSpeedDial: React.FC<NoteActionsSpeedDialProps> = ({
  top,
}) => {
  const handleSave = useActiveNoteStore((s) => s.save);
  const noteId = useActiveNoteStore((s) => s.noteId);
  const saveStatus = useActiveNoteStore((s) => s.saveStatus);
  const headerImageMarkdown = useActiveNoteStore((s) => s.headerImageMarkdown);
  const setHeaderImageModalOpen = useHeaderImageModalStore((s) => s.setOpen);
  const readOnly = useViewConfig((s) => s.config.readOnly);
  const editMode = useEditorSettings((s) => s.editMode);
  const { isPublic } = usePublicRouteReady({ timeoutMs: 0 });
  const { showSave, showShare, showDelete } = getNoteActionVisibility({
    isPublic,
    readOnly,
    editMode,
  });
  const canEditHeader = editMode && !readOnly;
  const { isRich, toggle: toggleSourceMode } = useSourceModeToggle();
  const { data: editorPreferences } = useEditorPreferences();
  const showSourceModeFab = editorPreferences.sourceModeFab;
  const { widthMode, cycleWidthMode } = useNoteWidthMode();
  const WidthIcon =
    WIDTH_MODE_ICONS[widthMode] ?? WidthNormalIcon;

  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const [spellcheckOpen, setSpellcheckOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const navigate = useNavigate();
  const deleteNote = useDeleteNote();
  const setMessage = useInfoStore((s) => s.setMessage);
  const { theme } = useThemeStore();
  const { isMobile } = useBreakpoint();

  const saveLabel =
    saveStatus === "saving"
      ? "Saving"
      : saveStatus === "saved"
        ? "Saved now"
        : saveStatus === "failed"
          ? "Failed to save"
          : saveStatus === "notSavable"
            ? "No Changes"
            : "Save";
  const saveIcon =
    saveStatus === "saving" ? (
      <CloudSyncIcon />
    ) : saveStatus === "saved" ? (
      <CloudDoneIcon />
    ) : saveStatus === "failed" ? (
      <ErrorOutlineIcon />
    ) : (
      <SaveIcon />
    );

  const handleCopyMarkdown = async () => {
    const markdown = useActiveNoteStore.getState().getContentWithHeader();
    const copied = await copyToClipboard(markdown);
    setMessage(
      new SnackbarUpdateImpl(
        copied ? "Copied as Markdown" : "Couldn't copy Markdown",
        copied ? "success" : "error",
      ),
    );
  };

  const runDelete = async () => {
    if (!noteId) {
      return;
    }
    try {
      await deleteNote.mutateAsync(noteId);
      setConfirmDeleteOpen(false);
      navigate("/");
    } catch {
      // Keep the dialog open; the mutation error is shown inline by
      // the ConfirmationModal.
    }
  };

  const actions: DialAction[] = [];
  if (showSave && editMode) {
    actions.push({
      key: "save",
      label: saveLabel,
      icon: saveIcon,
      onClick: () => void handleSave(),
      disabled: saveStatus === "saving",
    });
  }
  if (showShare) {
    actions.push({
      key: "share",
      label: "Share",
      icon: <ShareIcon />,
      onClick: () => setShareDialogOpen(true),
    });
  }
  actions.push({
    key: "width",
    label: "Change editor width",
    icon: <WidthIcon />,
    onClick: cycleWidthMode,
  });
  if (!showSourceModeFab) {
    actions.push({
      key: "source-mode",
      label: isRich ? "Source view" : "Rich editor",
      icon: isRich ? <CodeIcon /> : <ArticleIcon />,
      onClick: toggleSourceMode,
    });
  }
  if (canEditHeader) {
    actions.push({
      key: "header-image",
      label: headerImageMarkdown ? "Edit image" : "Add image",
      icon: <AddPhotoAlternateIcon />,
      onClick: () => setHeaderImageModalOpen(true),
    });
  }
  actions.push({
    key: "copy-markdown",
    label: "Copy as Markdown",
    icon: <ContentCopyIcon />,
    onClick: () => void handleCopyMarkdown(),
  });
  if (!isPublic && noteId && editMode) {
    actions.push({
      key: "spellcheck",
      label: "Spellcheck",
      icon: <SpellcheckIcon />,
      onClick: () => setSpellcheckOpen(true),
    });
  }
  if (showDelete) {
    actions.push({
      key: "permissions",
      label: "Permissions",
      icon: <AdminPanelSettingsIcon />,
      onClick: () => setPermissionsOpen(true),
    });
    actions.push({
      key: "delete",
      label: "Delete note",
      icon: <DeleteIcon color="error" />,
      onClick: () => setConfirmDeleteOpen(true),
      disabled: deleteNote.isPending,
    });
  }

  return (
    <>
      <SpeedDial
        ariaLabel="Note actions"
        direction="down"
        icon={
          <SpeedDialIcon
            icon={<MoreVertIcon />}
            openIcon={<CloseIcon />}
          />
        }
        sx={{
          position: "absolute",
          top: isMobile ? M2 : (top ?? M3),
          right: isMobile ? M2 : (top ?? M3),
          zIndex: 3,
          "& .MuiSpeedDialAction-fab": {
            backgroundColor: theme.elevate(
              theme.palette.background.paper,
              20,
            ),
            color: theme.palette.text.primary,
            boxShadow:
              theme.palette.mode === "light" ? theme.shadows[20] : "none",
            "&:hover": {
              backgroundColor: theme.elevate(
                theme.palette.background.paper,
                20,
              ),
            },
          },
          "& .MuiSpeedDial-fab": {
            backgroundColor: theme.elevate(
              theme.palette.background.paper,
              20,
            ),
            color: theme.palette.text.primary,
            boxShadow:
              theme.palette.mode === "light" ? theme.shadows[20] : "none",
            "&:hover": {
              backgroundColor: theme.elevate(
                theme.palette.background.paper,
                20,
              ),
            },
          },
        }}
        FabProps={{
          size: "medium",
          color: "inherit",
        }}
      >
        {actions.map((action) => (
          <SpeedDialAction
            key={action.key}
            icon={action.icon}
            title={action.label}
            slotProps={{ fab: { disabled: action.disabled } }}
            onClick={action.onClick}
          />
        ))}
      </SpeedDial>

      <ShareDialog
        noteId={noteId ?? ""}
        open={shareDialogOpen}
        onClose={() => setShareDialogOpen(false)}
      />
      <SpellcheckDialog
        open={spellcheckOpen}
        noteId={noteId ?? undefined}
        onClose={() => setSpellcheckOpen(false)}
      />
      <PermissionEditor
        open={permissionsOpen}
        onClose={() => setPermissionsOpen(false)}
        objectType="note"
        objectId={noteId ?? ""}
      />
      <ConfirmationModal
        title="Delete this note?"
        message="This permanently removes the note and its attachments. This action cannot be undone."
        confirmLabel="Delete"
        maxWidth="xs"
        open={confirmDeleteOpen}
        confirming={deleteNote.isPending}
        errorMessage={
          deleteNote.error instanceof Error ? deleteNote.error.message : null
        }
        onCancel={() => {
          if (!deleteNote.isPending) {
            setConfirmDeleteOpen(false);
          }
        }}
        onConfirm={() => {
          void runDelete();
        }}
      />
    </>
  );
};
