import { Box, Button, Stack, Switch, Typography } from "@mui/material";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import { Modal } from "../../components/Modal";
import { PanelSection } from "../../components/Panels/PanelSection";
import { KeyboardShortcut } from "../../utils/renderShortcut";
import {
  isOptInShortcut,
  shortcutConfig,
  shortcutDisplayKey,
} from "../../config/shortcuts";
import { useShortcutOptInStore } from "../../zustand/useShortcutOptInStore";
import { FeatureFlagName, useFeatureStore } from "../../zustand/FeatureStore";

export interface ShortcutOptInModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Per-shortcut opt-in configuration, opened from Settings > Shortcuts.
 * Every long-press shortcut that is marked `optIn` gets a switch; the
 * always-on Escape shortcuts and combo shortcuts are not listed here.
 */
export const ShortcutOptInModal: React.FC<ShortcutOptInModalProps> = ({
  open,
  onClose,
}) => {
  const optedInIds = useShortcutOptInStore(
    (state) => state.optedInShortcutIds,
  );
  const toggleShortcutOptIn = useShortcutOptInStore(
    (state) => state.toggleShortcutOptIn,
  );
  const featureEnabled = useFeatureStore(
    (state) => state.flags[FeatureFlagName.LongPressShortcuts],
  );

  return (
    <Modal open={open} onClose={onClose} maxWidth="sm">
      <Modal.Header
        icon={<KeyboardIcon />}
        title="Configure long-press shortcuts"
        subtitle="Choose which long-press actions are active"
      />
      <Modal.Body minHeight="auto">
        <Stack spacing={2}>
          {!featureEnabled && (
            <Typography variant="body2" color="text.secondary">
              Long-press shortcuts are currently off. Turn them on under
              Settings &gt; Shortcuts to use the selections below.
            </Typography>
          )}
          <Box sx={{ maxHeight: "55vh", overflowY: "auto", pr: 0.5 }}>
            <Stack spacing={2}>
              {Object.entries(shortcutConfig).map(([pageId, page]) => {
                const shortcuts = page.shortcuts.filter(isOptInShortcut);
                if (shortcuts.length === 0) return null;
                return (
                  <PanelSection
                    key={pageId}
                    title={page.label}
                    titleIcon={<KeyboardIcon fontSize="small" />}
                    bordered
                  >
                    <Stack spacing={1}>
                      {shortcuts.map((shortcut) => (
                        <Box
                          key={shortcut.id}
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1,
                          }}
                        >
                          <KeyboardShortcut
                            shortcut={shortcutDisplayKey(shortcut)}
                          />
                          <Typography variant="body2" sx={{ flex: 1 }}>
                            {shortcut.label}
                          </Typography>
                          <Switch
                            size="small"
                            checked={optedInIds.includes(shortcut.id)}
                            onChange={() =>
                              toggleShortcutOptIn(shortcut.id)
                            }
                            slotProps={{
                              input: {
                                "aria-label": `Enable ${shortcut.label}`,
                              },
                            }}
                          />
                        </Box>
                      ))}
                    </Stack>
                  </PanelSection>
                );
              })}
            </Stack>
          </Box>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button onClick={onClose}>Done</Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ShortcutOptInModal;
