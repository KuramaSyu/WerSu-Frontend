import {
  SPELLCHECK_PREFERENCE_VERSION,
  type SpellcheckPreference,
} from "../../../api/models/spellcheck";
import useInfoStore, {
  SnackbarUpdateImpl,
} from "../../../zustand/InfoStore";

/**
 * Persists one spell-check preference change and reports the outcome via
 * the app snackbar.
 */
export class SpellcheckPreferenceWriter {
  constructor(
    private readonly preference: SpellcheckPreference,
    private readonly save: (preference: SpellcheckPreference) => Promise<void>,
  ) {}

  async write(enabled: boolean, language: string | null): Promise<void> {
    await this.save({
      version: SPELLCHECK_PREFERENCE_VERSION,
      enabled,
      language: (language ?? this.preference.language) as SpellcheckPreference["language"],
    });
    useInfoStore.getState().setMessage(
      new SnackbarUpdateImpl(
        enabled ? "Spell check enabled for this note" : "Spell check disabled",
        "success",
      ),
    );
  }
}
