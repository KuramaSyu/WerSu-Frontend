import { useState } from "react";
import { Button, Stack, Switch } from "@mui/material";
import { FeatureFlagName, useFeatureStore } from "../../zustand/FeatureStore";
import { useShortcutOptInStore } from "../../zustand/useShortcutOptInStore";
import { ShortcutOptInModal } from "../Shortcuts/ShortcutOptInModal";
import { SettingsGroup, SettingsRow } from "./SettingsRow";

/**
 * Settings > Shortcuts.
 *
 * The feature flag is the master opt-in for long-press shortcuts; when
 * it is off only Escape actions stay active. Per-shortcut selection is
 * kept out of the settings page and lives in the configure modal so the
 * section stays compact.
 */
export const ShortcutsSection: React.FC = () => {
  const enabled = useFeatureStore(
    (state) => state.flags[FeatureFlagName.LongPressShortcuts],
  );
  const setFlag = useFeatureStore((state) => state.setFlag);
  const optedInCount = useShortcutOptInStore(
    (state) => state.optedInShortcutIds.length,
  );
  const [configureOpen, setConfigureOpen] = useState(false);

  return (
    <Stack spacing={2}>
      <SettingsGroup
        title="Long-press shortcuts"
        description="Hold a key to run an action. Escape actions always stay available; everything else is opt-in."
      >
        <SettingsRow
          title="Opt in to long-press shortcuts"
          description="When off, only Escape shortcuts (and tap combos) remain active."
          control={
            <Switch
              checked={enabled}
              onChange={(event) =>
                setFlag(FeatureFlagName.LongPressShortcuts, event.target.checked)
              }
              slotProps={{
                input: {
                  "aria-label": "Opt in to long-press shortcuts",
                },
              }}
            />
          }
        />
        <SettingsRow
          title="Configure shortcuts"
          description={`${optedInCount} shortcut${optedInCount === 1 ? "" : "s"} selected. Choose which long-press actions are enabled.`}
          control={
            <Button
              variant="outlined"
              size="small"
              onClick={() => setConfigureOpen(true)}
            >
              Configure
            </Button>
          }
        />
      </SettingsGroup>
      <ShortcutOptInModal
        open={configureOpen}
        onClose={() => setConfigureOpen(false)}
      />
    </Stack>
  );
};

export default ShortcutsSection;
