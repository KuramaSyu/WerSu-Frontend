import React, { useMemo, useState } from "react";
import { Box, Button } from "@mui/material";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import { useLocation, useNavigate } from "react-router-dom";
import { Modal } from "../../components/Modal";
import { getRelevantShortcutPageIds } from "../../config/shortcuts";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { useViewConfig } from "../../zustand/useViewConfig";
import { ShortcutsList } from "./ShortcutsList";

export interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  /**
   * Shortcut ids to omit in the relevant view (e.g. a global action that
   * a page-local override is currently replacing). Ignored when
   * "Show all" is active.
   */
  hiddenShortcutIds?: string[];
}

/**
 * Modal listing keyboard shortcuts, opened by Ctrl+/ from anywhere in
 * the app (see `GlobalShortcuts`).
 *
 * By default it shows only the shortcuts relevant where the user is:
 * the active page, matching the current editor state, plus the global
 * ones. A "Show all" button reveals the full catalogue.
 */
export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  open,
  onClose,
  hiddenShortcutIds,
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [showAll, setShowAll] = useState(false);
  const viewMode = useEditorSettings((s) => s.viewMode);
  const editMode = useEditorSettings((s) => s.editMode);
  const readOnly = useViewConfig((s) => s.config.readOnly);

  const relevantPageIds = useMemo(
    () => getRelevantShortcutPageIds(pathname),
    [pathname],
  );
  const editorState = useMemo(
    () => ({ viewMode, editMode, readOnly }),
    [viewMode, editMode, readOnly],
  );

  return (
    <Modal open={open} onClose={onClose} maxWidth="sm">
      <Modal.Header
        icon={<KeyboardIcon />}
        title="Keyboard shortcuts"
        subtitle="Hold long actions; tap the rest"
      />
      <Modal.Body minHeight="auto">
        <Box sx={{ maxHeight: "60vh", overflowY: "auto", pr: 0.5 }}>
          <ShortcutsList
            pageIds={showAll ? undefined : relevantPageIds}
            state={showAll ? undefined : editorState}
            hiddenIds={showAll ? undefined : hiddenShortcutIds}
            onGoToSettings={() => {
              onClose();
              navigate("/settings?cat=shortcuts");
            }}
          />
        </Box>
      </Modal.Body>
      <Modal.Footer>
        <Button size="small" onClick={() => setShowAll((value) => !value)}>
          {showAll ? "Show relevant only" : "Show all"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ShortcutsModal;
