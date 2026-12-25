/**
 * Result of a successful dialog interaction.
 *
 * - `string` when the dialog ran in `text` mode and the user confirmed.
 * - `File` when the dialog ran in `file` mode and the user picked a file.
 * - `null` when the user cancelled (closed backdrop, pressed Escape, or hit Cancel).
 */
export type DialogResult = string | File | null;

export type DialogMode = "text" | "file";

/**
 * Options accepted by the imperative dialog returned by `useDialog()`.
 *
 * Use `mode: "text"` for single-line prompts (default) and `mode: "file"`
 * for a drag-and-drop file picker that returns a `File`.
 */
export interface DialogOptions {
  title: string;
  /** Optional supporting line below the title. */
  subtitle?: string;
  /** Defaults to `"text"`. `"file"` renders a drag/drop upload zone. */
  mode?: DialogMode;
  /** Placeholder shown in the text input (text mode only). */
  placeholder?: string;
  /** Pre-filled value (text mode only). */
  initialValue?: string;
  /**
   * `accept` attribute for the hidden `<input type="file">` in file mode
   * (e.g. `"image/*"` or `"image/png,image/jpeg"`). Omit it to allow every
   * file type.
   */
  accept?: string;
  /** Headline shown inside the drop zone (file mode only). */
  dropText?: string;
  /** Secondary line shown inside the drop zone (file mode only). */
  dropHint?: string;
  /** Label of the confirm button. Defaults to `"OK"` / `"Upload"`. */
  confirmLabel?: string;
}

export type OpenDialog = (options: DialogOptions) => Promise<DialogResult>;
export type Resolver = (value: DialogResult) => void;
