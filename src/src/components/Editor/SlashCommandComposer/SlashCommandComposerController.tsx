import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider, type Theme } from "@mui/material/styles";
import type { Editor } from "@tiptap/core";
import type { SlashCommand } from "../slashCommandTypes";
import { SlashCommandComposer } from "./SlashCommandComposer";


export type SlashCommandComposerCancelReason = "dismiss" | "selection";

export interface SlashCommandComposerCallbacks {
  onExecute: (
    values: Record<string, string>,
    omittedArguments: readonly string[],
  ) => void;
  onCancel: (reason: SlashCommandComposerCancelReason) => void;
}

/**
 * Owns the ephemeral DOM node and React root for one open command
 * composer. The node is mounted as a ProseMirror widget decoration by
 * `SlashCommandComposerExtension`; disposing the controller unmounts the
 * UI and detaches all listeners.
 */
export class SlashCommandComposerController {
  readonly element: HTMLSpanElement;
  private readonly root: Root;
  private closed = false;
  private disposed = false;
  private readonly handleDocumentMouseDown: (event: MouseEvent) => void;
  private readonly handleSelectionUpdate: () => void;
  private readonly handleEditorFocus: () => void;

  constructor(
    readonly editor: Editor,
    readonly command: SlashCommand,
    readonly anchorPos: number,
    private readonly theme: Theme | undefined,
    private readonly callbacks: SlashCommandComposerCallbacks,
  ) {
    this.element = document.createElement("span");
    this.element.contentEditable = "false";
    this.element.dataset.slashCommandComposer = command.id;
    this.root = createRoot(this.element);
    // The composer lives in its own React root (it is mounted as a
    // ProseMirror widget), so it does not inherit the app's ThemeProvider
    // automatically. Pass the active theme through to keep MUI components
    // on the app's fonts/colours instead of MUI's default theme.
    const composer = <SlashCommandComposer controller={this} />;
    this.root.render(
      this.theme ? (
        <ThemeProvider theme={this.theme}>{composer}</ThemeProvider>
      ) : (
        composer
      ),
    );

    this.handleDocumentMouseDown = (event) => {
      if (this.closed) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (this.element.contains(target)) return;
      // Autocomplete suggestions are portalled outside the composer node.
      if (
        target instanceof Element &&
        target.closest("[data-slash-command-autocomplete]")
      ) {
        return;
      }
      this.cancel("selection");
    };
    this.handleSelectionUpdate = () => {
      if (this.closed) return;
      if (this.editor.state.selection.from !== this.anchorPos) {
        this.cancel("selection");
      }
    };
    // Tiptap/ProseMirror may focus the editor asynchronously (e.g. a
    // queued `editor.commands.focus(...)` animation frame), which would
    // steal focus from the argument input right after it mounted. Claim
    // it back as long as the composer is still open.
    this.handleEditorFocus = () => {
      if (this.closed || this.disposed) return;
      window.setTimeout(() => {
        if (this.closed || this.disposed) return;
        const active = document.activeElement;
        if (active instanceof HTMLElement && this.element.contains(active)) {
          return;
        }
        this.element.querySelector("input")?.focus();
      }, 0);
    };

    document.addEventListener("mousedown", this.handleDocumentMouseDown, true);
    this.editor.on("selectionUpdate", this.handleSelectionUpdate);
    this.editor.on("focus", this.handleEditorFocus);
  }

  /** Executes the command with the values currently entered in the UI. */
  execute(
    values: Record<string, string>,
    omittedArguments: readonly string[] = [],
  ): void {
    if (this.closed) return;
    this.closed = true;
    this.dispose();
    this.callbacks.onExecute(values, omittedArguments);
  }

  /**
   * Closes the composer without executing the command.
   *
   * `dismiss` means the user explicitly backed out (Escape/Backspace) and
   * the editor should regain focus; `selection` means the composer lost
   * focus because the user clicked elsewhere.
   */
  cancel(reason: SlashCommandComposerCancelReason = "dismiss"): void {
    if (this.closed) return;
    this.closed = true;
    this.dispose();
    this.callbacks.onCancel(reason);
  }

  /** Unmounts the UI without invoking callbacks (used by editor teardown). */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    document.removeEventListener(
      "mousedown",
      this.handleDocumentMouseDown,
      true,
    );
    this.editor.off("selectionUpdate", this.handleSelectionUpdate);
    this.editor.off("focus", this.handleEditorFocus);
    this.root.unmount();
  }
}
