import { useCallback, useMemo } from "react";
import type { NoteWidthMode } from "../../../api/models/ViewConfig";
import { useActiveNoteStore } from "../../../zustand/editorStore";
import { useEditorSettings } from "../../../zustand/useEditorSettings";
import { useViewConfig } from "../../../zustand/useViewConfig";
import type { HoldKeyAction } from "../../../hooks/useKeyHold";
import {
  getShortcutPage,
  isComboShortcut,
  isOptInShortcut,
  isShortcutEnabled,
  matchesShortcutState,
  type ShortcutState,
} from "../../../config/shortcuts";
import { useEffectiveShortcutOptInIds } from "../../../zustand/useShortcutOptInStore";

/** Page id in `config/shortcuts.json` that this hook resolves. */
const PAGE_ID = "note";

/**
 * A hold-to-run editor shortcut plus whether it applies to the current
 * editor state. The panel renders every entry (dimming the inactive
 * ones) while the floating action bar only listens to the active set.
 */
export interface EditorShortcut extends HoldKeyAction {
  available: boolean;
  /** True when the action requires an explicit opt-in to become active. */
  optIn: boolean;
  /** True while the user has opted this shortcut in. */
  optedIn: boolean;
  /** True when the shortcut is both applicable and opted in. */
  enabled: boolean;
}

export interface EditorModeShortcuts {
  /** Every shortcut, active or not, for the reference panel. */
  shortcuts: EditorShortcut[];
  /** The currently-applicable subset, fed to `HoldKeyActionBar`. */
  actions: HoldKeyAction[];
}

/**
 * Runtime collaborators the shortcut handlers need. All optional so
 * read-only consumers (the reference panel) can resolve the catalogue
 * without wiring up width transitions.
 */
export interface EditorModeShortcutOptions {
  /** Switches the editor width preset (F/W/N shortcuts). */
  setWidthMode?: (mode: NoteWidthMode) => void;
  /**
   * Handles leaving write mode (autosave / empty-note prompt). When
   * omitted the shortcut simply flips the mode, which keeps the
   * read-only reference panel working without wiring the controller.
   */
  onLeaveWriteMode?: () => void;
}

/**
 * Resolves the `note` page's shortcuts from the shared JSON catalogue
 * and binds each id to its runtime handler.
 *
 * "Insert mode" is the editor's write mode (`editMode`). The Escape
 * shortcut is contextual: while the source view is open it leaves the
 * source editor; otherwise, while in insert mode, it leaves insert
 * mode. The "I" shortcut enters insert mode from read mode, and "S"
 * opens the source editor from either mode. "F"/"W"/"N" jump the
 * width preset to full/wide/normal.
 */
export function useEditorModeShortcuts(
  options: EditorModeShortcutOptions = {},
): EditorModeShortcuts {
  const { setWidthMode, onLeaveWriteMode } = options;
  const viewMode = useEditorSettings((s) => s.viewMode);
  const editMode = useEditorSettings((s) => s.editMode);
  const setViewMode = useEditorSettings((s) => s.setViewMode);
  const setWrite = useEditorSettings((s) => s.setWrite);
  const setSourceMarkdown = useActiveNoteStore((s) => s.setSourceMarkdown);
  const getContent = useActiveNoteStore((s) => s.getContent);
  const setContent = useActiveNoteStore((s) => s.setContent);
  const readOnly = useViewConfig((s) => s.config.readOnly);
  const optedInIds = useEffectiveShortcutOptInIds();

  const leaveSource = useCallback(() => {
    // Read the markdown on demand rather than subscribing: this hook is
    // also used by the rail panel, which must not re-render per keystroke.
    const sourceMarkdown = useActiveNoteStore.getState().sourceMarkdown;
    // `force`: the source buffer already claimed this markdown via
    // `setSourceMarkdown`, so the dedupe guard would otherwise skip
    // applying the user's source edits to the rich editor.
    setContent(sourceMarkdown, true);
    setViewMode("rich");
  }, [setContent, setViewMode]);

  const openSource = useCallback(() => {
    // `getContent` serialises the rich editor while in rich mode and
    // returns the stored markdown while already in source mode.
    setSourceMarkdown(getContent());
    setViewMode("source");
  }, [getContent, setSourceMarkdown, setViewMode]);

  const enterInsert = useCallback(() => setWrite(true), [setWrite]);
  const leaveInsert = useCallback(() => {
    if (onLeaveWriteMode) {
      onLeaveWriteMode();
      return;
    }
    setWrite(false);
  }, [onLeaveWriteMode, setWrite]);

  // id -> runtime callback. Kept separate from the JSON so the config
  // stays pure data (page, keys, state) that any UI can read.
  const handlers = useMemo<Record<string, () => void>>(() => {
    const map: Record<string, () => void> = {
      "note.leaveSource": leaveSource,
      "note.openSource": openSource,
      "note.enterInsert": enterInsert,
      "note.leaveInsert": leaveInsert,
    };
    // Width shortcuts are only meaningful where a width transition can
    // actually run (the live editor). The reference panel resolves the
    // catalogue without them and simply gets the no-op fallback.
    if (setWidthMode) {
      map["note.widthNormal"] = () => setWidthMode("normal");
      map["note.widthWide"] = () => setWidthMode("wide");
      map["note.widthFull"] = () => setWidthMode("full");
    }
    return map;
  }, [leaveSource, openSource, enterInsert, leaveInsert, setWidthMode]);

  const shortcuts = useMemo<EditorShortcut[]>(() => {
    const page = getShortcutPage(PAGE_ID);
    if (!page) return [];
    const state: ShortcutState = { viewMode, editMode, readOnly };
    return page.shortcuts
      .filter((shortcut) => !isComboShortcut(shortcut))
      .map((shortcut) => {
        const optIn = isOptInShortcut(shortcut);
        const optedIn = !optIn || optedInIds.includes(shortcut.id);
        const available = matchesShortcutState(shortcut.when, state);
        return {
          id: shortcut.id,
          key: shortcut.key ?? "",
          keyLabel: shortcut.keyLabel,
          label: shortcut.label,
          // A tap action fires as soon as the key goes down.
          duration: shortcut.hold === false ? 0 : undefined,
          allowInTextFields: shortcut.allowInTextFields,
          available,
          optIn,
          optedIn,
          enabled: available && isShortcutEnabled(shortcut, optedInIds),
          onTrigger: handlers[shortcut.id] ?? (() => undefined),
        };
      });
  }, [viewMode, editMode, readOnly, handlers, optedInIds]);

  const actions = useMemo<HoldKeyAction[]>(
    () =>
      shortcuts
        .filter((shortcut) => shortcut.enabled)
        .map((shortcut) => ({
          id: shortcut.id,
          key: shortcut.key,
          keyLabel: shortcut.keyLabel,
          label: shortcut.label,
          duration: shortcut.duration,
          allowInTextFields: shortcut.allowInTextFields,
          onTrigger: shortcut.onTrigger,
        })),
    [shortcuts],
  );

  return { shortcuts, actions };
}
