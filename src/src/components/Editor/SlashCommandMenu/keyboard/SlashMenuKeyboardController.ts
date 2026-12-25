import type { Editor } from "@tiptap/core";
import type { SlashCommand } from "../../slashCommandTypes";
import {
  isSlashCommandContext,
  shouldHandleSlashMenuArrowKey,
} from "../slashCommandActions";
import { dismissSlashMenu } from "../slashMenuState";

export interface SlashMenuKeyboardControllerOptions {
  editor: Editor;
  isEnabled: () => boolean;
  getSelectedIndex: () => number;
  getMatchingCommands: (editor: Editor) => SlashCommand[];
  onSelectedIndexChange: (updater: (previous: number) => number) => void;
  onActivate: (command: SlashCommand) => void;
}

/**
 * Owns the DOM keydown listeners for the slash menu: arrow-key
 * navigation inside the highlighted list, and Enter/Tab/Escape activation.
 *
 * Listening on the document keeps the menu usable after focus has
 * wandered (clicking elsewhere in the note, then back onto the slash
 * text). The editor-DOM listener remains as a fallback for detached
 * editor fixtures (unit tests) where events never reach the document.
 */
export class SlashMenuKeyboardController {
  // The same event can reach both listeners (document capture and the
  // editor DOM fallback for detached fixtures); activate once.
  private readonly handledEvents = new WeakSet<Event>();
  private readonly handleArrowKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    // Only steal the arrow keys when the menu is actually open. The
    // listener is capture-phase and mounted for the editor's whole
    // lifetime, so an unconditional `preventDefault()` here would
    // swallow every vertical caret movement in the document (the
    // default ProseMirror arrow-up/down keymap lives on `keydown`).
    // Note: the fallback branch in `isSlashCommandContext` also keeps
    // the menu open for pasted content that starts with `/`.
    if (
      !shouldHandleSlashMenuArrowKey(
        this.options.editor,
        this.options.isEnabled(),
      )
    ) {
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.options.onSelectedIndexChange((previous) =>
        previous > 0 ? previous - 1 : 0,
      );
    } else {
      event.preventDefault();
      const count = this.options.getMatchingCommands(
        this.options.editor,
      ).length;
      this.options.onSelectedIndexChange((previous) =>
        previous < count - 1 ? previous + 1 : previous,
      );
    }
  };

  private readonly handleActivationKeyDown = (event: KeyboardEvent) => {
    if (this.handledEvents.has(event)) {
      return;
    }
    const isActivationKey = event.key === "Enter" || event.key === "Tab";
    const isEscapeKey = event.key === "Escape";
    if (!isActivationKey && !isEscapeKey) {
      return;
    }

    const editor = this.options.editor;
    if (
      !this.options.isEnabled() ||
      !editor.isEditable ||
      !isSlashCommandContext(editor)
    ) {
      return;
    }

    // Do not steal keys from unrelated inputs/buttons outside the menu;
    // body/menu/editor focus are the cases that belong to us.
    const active = document.activeElement as HTMLElement | null;
    const target = event.target as HTMLElement | null;
    const inEditor =
      active === editor.view.dom ||
      editor.view.dom.contains(active) ||
      target === editor.view.dom ||
      editor.view.dom.contains(target);
    const inMenu =
      (active instanceof Element &&
        Boolean(active.closest("[data-slash-command-menu]"))) ||
      (target instanceof Element &&
        Boolean(target.closest("[data-slash-command-menu]")));
    const isBody = !active || active === document.body;
    if (!inEditor && !inMenu && !isBody) {
      return;
    }

    this.handledEvents.add(event);

    if (isEscapeKey) {
      dismissSlashMenu(editor.view);
      return;
    }

    // Most relevant command is always the first after scoring/sorting.
    // Compute the matches from the *current* editor state instead of the
    // React render closure: the last typed character and Tab can land in
    // the same tick, before `useEditorState` has re-rendered the menu.
    const currentMatches = this.options.getMatchingCommands(editor);
    const selectedIndex = this.options.getSelectedIndex();
    const selectedCommand =
      currentMatches[
        Math.min(selectedIndex, Math.max(0, currentMatches.length - 1))
      ];
    if (!selectedCommand) {
      return;
    }

    event.preventDefault();
    this.options.onActivate(selectedCommand);
  };

  constructor(private readonly options: SlashMenuKeyboardControllerOptions) {}

  /** Registers the listeners and returns a cleanup function. */
  attach(): () => void {
    const { editor } = this.options;
    document.addEventListener("keydown", this.handleActivationKeyDown, true);
    editor.view.dom.addEventListener(
      "keydown",
      this.handleActivationKeyDown,
      true,
    );
    editor.view.dom.addEventListener("keydown", this.handleArrowKeyDown, true);

    return () => {
      document.removeEventListener(
        "keydown",
        this.handleActivationKeyDown,
        true,
      );
      if (editor.view && !editor.isDestroyed) {
        editor.view.dom.removeEventListener(
          "keydown",
          this.handleActivationKeyDown,
          true,
        );
        editor.view.dom.removeEventListener(
          "keydown",
          this.handleArrowKeyDown,
          true,
        );
      }
    };
  }
}
