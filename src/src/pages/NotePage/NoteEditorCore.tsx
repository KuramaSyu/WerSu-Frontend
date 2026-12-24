// ---------------------------------------------------------------------------
// NoteEditorCore
// Pure editor coordinator: renders the Tiptap editor and wires bridges
// to the Yjs document. Does NOT know how the collab session was
// sourced (Editor.tsx picks the hook). ydoc/provider may be null; in
// that case useNoteEditor falls back to a per-mount empty Y.Doc so the
// Tiptap Collaboration extension still has a document to bind to. This
// file is intentionally a thin coordinator; per-keystroke work lives
// in the *.hook.tsx / Bridge.tsx / Controller.tsx siblings.
// ---------------------------------------------------------------------------

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Box, Paper, Typography } from "@mui/material";
import { alpha, getOverlayAlpha } from "@mui/material/styles";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import type { Note } from "../../api/models/search";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { useViewConfig } from "../../zustand/useViewConfig";
import { useActiveNoteStore } from "../../zustand/editorStore";
import { useDraftStore } from "../../zustand/useDraftStore";
import { useHeaderImageModalStore } from "../../zustand/useHeaderImageModalStore";
import { useThemeStore } from "../../zustand/useThemeStore";
import { useThemeBackgroundStore } from "../../zustand/useThemeBackgroundStore";
import { FeatureFlagName, useFeatureStore } from "../../zustand/FeatureStore";
import { useAppearanceSettings } from "../../zustand/useAppearanceSettings";
import { useUpdateNote } from "../../api/queries/useNoteQueries";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { useLayout } from "../../LayoutProvider";
import { M2, M3, MAIN_PANEL_ELEVATION } from "../../statics";
import { getNoteEditorWidths } from "./Panel/noteWidthMode";
import { DialogProvider } from "./InputDialog";
import { LiveUsersBridge } from "./LiveUsersBridge";
import { CollabStatusBridge } from "./CollabStatusBridge";
import { MenuVisibilityBridge } from "../../components/Editor/MenuVisibilityBridge";
import { InsertSpeedDial } from "./SpeedDial";
import { NoteActionsSpeedDial } from "./Panel/NoteActionsSpeedDial";
import { AttachmentPreviewModal } from "../../components/Editor/controllers/AttachmentPreviewModal";
import { imageLinkToBlock } from "./editorFormatUtils";
import { useNoteEditor } from "./NoteEditorCore.hook";
import { OutlineBridge } from "./OutlineBridge";
import { NoteStatsBridge } from "./NoteStatsBridge";
import { DraftTrackerBridge } from "./DraftTrackerBridge";
import { CollabSyncBridge } from "./CollabSyncBridge";
import { LatexDialogController } from "./LatexDialogController";
import { FileUploadDialogController } from "./FileUploadDialogController";
import { NoteTitleBar } from "./NoteTitleBar";
import { NoteRichEditor } from "./NoteRichEditor";
import { FindReplaceBar } from "./FindReplaceBar";
import { SpellcheckController } from "../../components/Editor/SpellcheckController";
import {
  NoteSourceEditor,
  type NoteSourceEditorHandle,
} from "./NoteSourceEditor";
import { useEditorSlashCommands } from "./EditorSlashCommands.hook";
import { type LatexDialogOpenParams } from "./LatexDialogController.utils";
import type { EditorContextMenuOpener } from "../../components/RightClick/EditorRightClickMenu";
import { logRerender } from "./editorRenderLog";
import { CollabConflictController } from "./CollabConflictController";
import { SavedVersionChoiceController } from "./SavedVersionChoiceController";
import { HoldKeyActionBar } from "../../components/HoldKeyActionBar";
import { useEditorModeShortcuts } from "./Panel/useEditorModeShortcuts";
import { useLeaveWriteMode } from "./useLeaveWriteMode";
import { useNoteWidthMode } from "./Panel/useNoteWidthMode";
import { useEditorBackdropBlurImage } from "./useEditorBackdropBlurImage";
import { HeaderImageBanner } from "../../components/HeaderImage/HeaderImageBanner";
import { ImageUploadModal } from "../../components/DirectoryEdit/ImageUploadModal";
import {
  NOTE_HEADER_IMAGE_ALT,
  buildHeaderImageMarkdown,
  composeNoteContent,
  extractImageUrl,
  findNoteHeaderImage,
} from "../../utils/headerImage";

export interface NoteEditorProps {
  note?: Note;
  noteId?: string;
  fetchError: string | null;
  onNoteUpdated: (note: Note) => void;
  /** When true, the editor closes the left rail on mount unless the user explicitly opened it. */
  hideLeftPanel?: boolean;
}

export interface NoteEditorCoreProps extends NoteEditorProps {
  ydoc: Y.Doc | null;
  provider: HocuspocusProvider | null;
}


/** Inner component that actually consumes useDialog(). Lives behind a DialogProvider. */
const NoteEditorCoreInner: React.FC<NoteEditorCoreProps> = ({
  note,
  noteId,
  onNoteUpdated,
  ydoc,
  provider,
  hideLeftPanel,
}) => {
  logRerender("NoteEditorCoreInner", {
    hasNote: !!note,
    hasEditor: false, // see below
    hasYdoc: !!ydoc,
    hasProvider: !!provider,
  });
  // Per-field selectors on the active-note store. Without them a per-
  // keystroke title or source change re-renders the whole tree.
  const title = useActiveNoteStore((s) => s.title);
  const setTitle = useActiveNoteStore((s) => s.setTitle);
  const sourceMarkdown = useActiveNoteStore((s) => s.sourceMarkdown);
  const setSourceMarkdown = useActiveNoteStore((s) => s.setSourceMarkdown);
  const seedSourceMarkdown = useActiveNoteStore((s) => s.seedSourceMarkdown);
  const headerImageMarkdown = useActiveNoteStore((s) => s.headerImageMarkdown);
  const setHeaderImageMarkdown = useActiveNoteStore(
    (s) => s.setHeaderImageMarkdown,
  );

  const viewMode = useEditorSettings((s) => s.viewMode);
  const editMode = useEditorSettings((s) => s.editMode);
  const widthMode = useViewConfig((s) => s.config.widthMode);
  const readOnly = useViewConfig((s) => s.config.readOnly);

  const { mutateAsync: updateNote } = useUpdateNote();
  const { isMobile } = useBreakpoint();
  const { leftPanelOpen, leftPanelUserOverride, setLeftPanelOpen } =
    useLayout();
  const { theme } = useThemeStore();
  const noteEditorBackgroundBlur = useFeatureStore(
    (s) => s.flags[FeatureFlagName.NoteEditorBackgroundBlur],
  );
  const disableBlur = useFeatureStore(
    (s) => s.flags[FeatureFlagName.DisableBlur],
  );
  const ignoreBackgroundImage = useFeatureStore(
    (s) => s.flags[FeatureFlagName.IgnoreBackgroundImage],
  );
  const { noteEditorBackgroundBlurAmount } = useAppearanceSettings();
  const themeHasBackgroundImage =
    !ignoreBackgroundImage &&
    (Boolean(theme.custom.chosenBackgroundImage) ||
      theme.custom.backgroundImages.length > 0);
  const showBackgroundBlur =
    !disableBlur &&
    noteEditorBackgroundBlur &&
    themeHasBackgroundImage &&
    noteEditorBackgroundBlurAmount > 0;
  // Match the tint that AppShell's elevation-1 TranslucentPaper applies
  // to the main surface (50% alpha). The backdrop copy is blurred image
  // + this uniform tint, which is the same composite the old
  // backdrop-filter sampled from the layers behind the card.
  const backdropTint = alpha(theme.palette.background.paper, 0.5);
  // MUI's elevation variant paints a white overlay on Paper in dark mode.
  // The frosted layer sits on top of the Paper background, so that overlay
  // has to be reproduced explicitly here; otherwise the card loses its
  // paper tint.
  const paperOverlayTint =
    theme.palette.mode === "dark"
      ? alpha("#fff", getOverlayAlpha(1))
      : null;
  const backdropOverlays = [
    paperOverlayTint !== null
      ? `linear-gradient(${paperOverlayTint}, ${paperOverlayTint})`
      : null,
    `linear-gradient(${backdropTint}, ${backdropTint})`,
  ]
    .filter((layer): layer is string => layer !== null)
    .join(", ");
  // Bake the extra blur once. Moving the card during scrolling or the
  // top-bar hide/reveal animation then only repaints a static image instead
  // of re-running a blur shader every frame.
  const editorBackdrop = useEditorBackdropBlurImage(
    showBackgroundBlur,
    noteEditorBackgroundBlurAmount,
  );
  // The baked image is async (and can fail on browsers without canvas WebP
  // encoding). Keep the old filter-based layer as an immediate fallback so
  // the card is never sharp while generation runs.
  const backgroundSource = useThemeBackgroundStore((s) => s.resolvedUrl);
  const forceFullWidth = isMobile;
  const { body: editorWidth, paper: paperWidth } = getNoteEditorWidths(
    widthMode,
    forceFullWidth,
  );

  // Stable ref the math extension's onClick and slash commands call
  // into. LatexDialogController updates it on every render.
  const latexOpenerRef = useRef<
    ((params: LatexDialogOpenParams) => void) | null
  >(null);

  // Stable ref the editor's contextmenu handler calls into. Kept
  // pointed at a live handler by EditorRightClickMenu (rendered in
  // NoteRichEditor) so the editor config never rebuilds.
  const contextMenuOpenerRef = useRef<EditorContextMenuOpener | null>(null);

  const sourceEditorRef = useRef<NoteSourceEditorHandle | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const titleRowRef = useRef<HTMLDivElement | null>(null);
  // Vertical offset of the speed dial so its 48px FAB is centred on the
  // page title line (works for plain titles as well as banner titles).
  const [speedDialTop, setSpeedDialTop] = useState<number | undefined>(
    undefined,
  );


  // User-facing setters that also flag the note as a draft. The seed
  // effects below deliberately keep calling the raw store setters, so
  // merely opening a note never creates a draft on its own.
  const setTitleFromUser = useCallback(
    (nextTitle: string) => {
      // Read the previous value before writing so we can record the
      // magnitude of the edit (length delta is a cheap proxy).
      const previous = useActiveNoteStore.getState().title;
      setTitle(nextTitle);
      if (noteId) {
        useDraftStore.getState().markDraft(noteId, {
          changedChars: Math.abs(nextTitle.length - previous.length),
        });
      }
    },
    [setTitle, noteId],
  );

  const setSourceMarkdownFromUser = useCallback(
    (markdown: string) => {
      const previous = useActiveNoteStore.getState().sourceMarkdown;
      setSourceMarkdown(markdown);
      if (noteId) {
        useDraftStore.getState().markDraft(noteId, {
          changedChars: Math.abs(markdown.length - previous.length),
        });
      }
    },
    [setSourceMarkdown, noteId],
  );

  // Honour hideLeftPanel on mount: when the caller asks for the left
  // rail to be hidden, close it unless the user explicitly toggled it.
  useEffect(() => {
    if (!hideLeftPanel) return;
    if (leftPanelUserOverride) return;
    if (leftPanelOpen) {
      setLeftPanelOpen(false);
    }
    // leftPanelUserOverride flips on the next mount and we do not
    // want to re-run when it does; the gate above is sufficient.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hideLeftPanel]);

  // Sync title and source markdown from the loaded note. Guarded by
  // note?.id so a re-render with the same note does not clobber edits.
  useEffect(() => {
    setTitle(note?.title ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.id]);

  useEffect(() => {
    if (note) {
      // The header image is rendered as a banner above the editor, so
      // keep it out of the body the editor receives.
      setHeaderImageMarkdown(
        findNoteHeaderImage(note.content)?.markdown ?? null,
      );
      // The source buffer keeps the full Markdown (header included)
      // so source mode shows the `HeaderImage` line. The rich editor
      // strips it internally when `setContent` writes to the Y.Doc.
      // Use the seed setter: it mirrors the source buffer without
      // marking the markdown as already-written, so the seed effect in
      // `useNoteEditor` still loads it into the editor. This matters on
      // a cache miss, where the note resolves *after* the editor has
      // mounted and the editor's `setEditor` reset has already run.
      seedSourceMarkdown(note.content || note.stripped_content || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.id]);

  // Header image state: derived from the store so an upload updates the
  // banner immediately, before the note query refetch lands.
  const headerImageUrl = useMemo(
    () => extractImageUrl(headerImageMarkdown),
    [headerImageMarkdown],
  );

  useLayoutEffect(() => {
    const paper = paperRef.current;
    const titleRow = titleRowRef.current;
    if (!paper || !titleRow) {
      return;
    }
    const measure = () => {
      const paperRect = paper.getBoundingClientRect();
      const titleRect = titleRow.getBoundingClientRect();
      const next =
        titleRect.top - paperRect.top + titleRect.height / 2 - 48 / 2;
      setSpeedDialTop((current) =>
        current !== undefined && Math.abs(current - next) < 0.5
          ? current
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(paper);
    observer.observe(titleRow);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [headerImageUrl]);
  const headerModalOpen = useHeaderImageModalStore((s) => s.open);
  const setHeaderModalOpen = useHeaderImageModalStore((s) => s.setOpen);

  // The open flag is shared (the top-bar overflow menu opens the same
  // modal), so clear it when this editor goes away rather than leaving
  // it set for the next note.
  useEffect(
    () => () => {
      useHeaderImageModalStore.getState().setOpen(false);
    },
    [],
  );

  const handleHeaderUploaded = useCallback(
    (markdownUrl: string) => {
      const url = extractImageUrl(markdownUrl);
      if (!url) {
        return;
      }
      const header = buildHeaderImageMarkdown(url, NOTE_HEADER_IMAGE_ALT);
      setHeaderImageMarkdown(header);
      if (!noteId) {
        return;
      }
      // Persist immediately so the header survives a reload. The body
      // is read from the store so a live collab session's unsaved body
      // is not lost.
      const body = useActiveNoteStore.getState().getContent();
      void updateNote({
        noteId,
        content: composeNoteContent(body, header),
      }).catch((error: unknown) => {
        console.error("Failed to save the header image", error);
      });
    },
    [noteId, setHeaderImageMarkdown, updateNote],
  );

  // Insertion helper: routes the link to the active surface. Used by
  // the file-upload dialog. Memoized so it does not re-fire per key.
  const insertAtCurrentPosition = useCallback(
    (text: string) => {
      const block = imageLinkToBlock(text, viewMode);
      if (viewMode === "rich") {
        // No-op for non-slash flows; the file dialog's rich-mode path
        // already uses editor.chain().uploadAttachment.
        return;
      }
      const range = sourceEditorRef.current?.getSelectionRange();
      const start = range?.start ?? sourceMarkdown.length;
      const end = range?.end ?? sourceMarkdown.length;
      const newValue =
        sourceMarkdown.substring(0, start) +
        block +
        sourceMarkdown.substring(end);
      setSourceMarkdownFromUser(newValue);
    },
    [viewMode, sourceMarkdown, setSourceMarkdownFromUser],
  );

  // Hold-to-run editor shortcuts (shared with the right-rail
  // Shortcuts panel). The floating bar is the visible feedback. The
  // width shortcuts reuse the toolbar's transition controller so
  // entering/leaving `full` moves the side panels the same way.
  const { setWidthMode } = useNoteWidthMode();
  const { requestLeave, dialog: leaveWriteModeDialog } = useLeaveWriteMode();
  const { actions: holdShortcuts } = useEditorModeShortcuts({
    setWidthMode,
    onLeaveWriteMode: requestLeave,
  });

  // Memoized slash command list. Without useMemo the array identity
  // changes per render and retriggers BubbleMenu plugin teardown.
  const slashCommands = useEditorSlashCommands({ latexOpenerRef });

  // Build the Tiptap editor. Effects inside the hook mirror the editor
  // refs into the active-note store and sync editMode with isEditable.
  const editor = useNoteEditor({
    noteId,
    ydoc,
    provider,
    note,
    onNoteUpdated,
    updateNote,
    latexOpenerRef,
    contextMenuOpenerRef,
  });

  return (
    <>
      <Paper
        ref={paperRef}
        // AppShell already provides the page card surface; the editor sits
        // on top of it at the main-panel elevation so both surfaces resolve
        // to the same base + overlay composite.
        elevation={MAIN_PANEL_ELEVATION}
        sx={{
          // The frosted layer below is absolutely positioned relative to
          // this card.
          position: "relative",
          // With a background image the card stays transparent so the
          // blurred backdrop / image shows through. Without one there is
          // nothing to reveal, and the outlet's dot texture must not bleed
          // through the note surface -- so paint the same base colour the
          // shell paper uses.
          backgroundColor: themeHasBackgroundImage
            ? "transparent"
            : theme.palette.background.paper,
          borderRadius: 2,
          // On mobile the outer Paper has no padding so the editor fills
          // the screen; AppShell's safe-area padding still applies below.
          px: forceFullWidth ? 0 : M3,
          my: forceFullWidth ? 0 : M2,

          mx: "auto",
          transition: (t) =>
            t.transitions.create("width", {
              duration: t.transitions.duration.complex,
            }),
          width: paperWidth,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {showBackgroundBlur && editorBackdrop && (
          // Keep the blurred backdrop itself stationary in the viewport and
          // clip it to the moving card. Moving / resizing the card then only
          // changes a cheap clip path instead of repainting the backdrop.
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              clipPath: (t) =>
                `inset(0 round ${String(Number(t.shape.borderRadius) * 2)}px)`,
            }}
          >
            <Box
              data-testid="note-editor-backdrop-blur"
              sx={{
                position: "fixed",
                inset: 0,
                backgroundImage: `${backdropOverlays}, url("${editorBackdrop.url}")`,
                backgroundSize: `${String(editorBackdrop.width)}px ${String(editorBackdrop.height)}px`,
                backgroundPosition: `${String(-editorBackdrop.offsetX)}px ${String(-editorBackdrop.offsetY)}px`,
                backgroundRepeat: "no-repeat",
              }}
            />
          </Box>
        )}
        {showBackgroundBlur && !editorBackdrop && backgroundSource && (
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              clipPath: (t) =>
                `inset(0 round ${String(Number(t.shape.borderRadius) * 2)}px)`,
            }}
          >
            <Box
              data-testid="note-editor-backdrop-blur-fallback"
              sx={{
                position: "fixed",
                inset: 0,
                backgroundImage: `${backdropOverlays}, url("${backgroundSource}")`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundRepeat: "no-repeat",
                filter: `blur(${noteEditorBackgroundBlurAmount}px)`,
              }}
            />
          </Box>
        )}
        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            height: "auto",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: M3,
          }}
          onClick={(event) => {
            // only focus editor if the paper itself was clicked, not a child
            if (event.target !== event.currentTarget) {
              return;
            }
            editor?.commands.focus("end");
          }}
        >
          {/* The title is only editable while the editor is in edit
              mode. Read-only shares stay non-editable even there. The
              right padding keeps the title (and banner action) clear of
              the speed dial pinned to the editor's top-right corner. */}
          <Box sx={{ pr: 6, pl: forceFullWidth ? M2 : 0 }}>
            {headerImageUrl ? (
              <Box
                sx={{
                  mx: forceFullWidth ? 0 : `-${M3}`,
                  position: "relative",
                }}
              >
                <HeaderImageBanner
                  imageUrl={headerImageUrl}
                  alt={NOTE_HEADER_IMAGE_ALT}
                >
                  <Box ref={titleRowRef} sx={{ width: "100%" }}>
                    <NoteTitleBar
                      title={title}
                      setTitle={setTitleFromUser}
                      forceFullWidth={forceFullWidth}
                      readOnly={readOnly || !editMode}
                      fitContent
                    />
                  </Box>
                </HeaderImageBanner>
              </Box>
            ) : (
              <Box ref={titleRowRef}>
                <NoteTitleBar
                  title={title}
                  setTitle={setTitleFromUser}
                  forceFullWidth={forceFullWidth}
                  readOnly={readOnly || !editMode}
                />
              </Box>
            )}
          </Box>

          {editor && viewMode === "rich" && (
            <NoteRichEditor
              editor={editor}
              editMode={editMode}
              editorWidth={editorWidth}
              extraCommands={slashCommands}
              contextMenuOpenerRef={contextMenuOpenerRef}
            />
          )}

          {viewMode === "source" && (
            <NoteSourceEditor
              ref={sourceEditorRef}
              sourceMarkdown={sourceMarkdown}
              setSourceMarkdown={setSourceMarkdownFromUser}
              editorWidth={editorWidth}
            />
          )}

          {!editor && (
            <Typography color="textSecondary">Loading editor...</Typography>
          )}
        </Box>
        <NoteActionsSpeedDial top={speedDialTop} />
      </Paper>

      {/* Floating editor actions */}
      <InsertSpeedDial
        editor={editor}
        sourceMarkdown={sourceMarkdown}
        onLeaveWriteMode={() => void requestLeave()}
      />
      {leaveWriteModeDialog}

      {/* VS Code-style find/replace. Mounted even when closed so it can
          capture Ctrl/Cmd+F before the browser's native find UI. */}
      <FindReplaceBar
        editor={editor}
        viewMode={viewMode}
        editMode={editMode}
        readOnly={readOnly}
        sourceMarkdown={sourceMarkdown}
        setSourceMarkdown={setSourceMarkdownFromUser}
      />

      {/* Hold-to-run editor shortcuts; the right rail lists them. */}
      <SpellcheckController noteId={noteId} editor={editor} />
      <HoldKeyActionBar
        active={holdShortcuts.length > 0}
        capture={false}
        actions={holdShortcuts}
      />

      {/* Header image picker. Shared by the banner's image button and
          the top-bar overflow menu. */}
      <ImageUploadModal
        open={headerModalOpen}
        onClose={() => setHeaderModalOpen(false)}
        onUploaded={handleHeaderUploaded}
        currentImageUrl={headerImageUrl ?? undefined}
        getReadmeNoteId={async () => noteId ?? null}
      />

      {/* Imperative dialogs. Each owns its own state and re-renders
          independently of the editor body. */}
      <FileUploadDialogController
        noteId={noteId}
        directoryId={note?.get_dir()}
        editor={editor}
        insertAtCurrentPosition={insertAtCurrentPosition}
      />
      <LatexDialogController editor={editor} triggerRef={latexOpenerRef} />
      <AttachmentPreviewModal />

      {/* Bridges: render nothing, own side-effect subscriptions off
          the per-keystroke render path. */}
      <OutlineBridge editor={editor} />
      <NoteStatsBridge editor={editor} ydoc={ydoc} />
      <DraftTrackerBridge editor={editor} noteId={noteId} />
      <CollabSyncBridge
        editor={editor}
        ydoc={ydoc}
        provider={provider}
        editMode={editMode}
        noteId={noteId}
      />
      <LiveUsersBridge noteId={noteId} provider={provider} enabled={editMode} />
      <CollabStatusBridge
        noteId={noteId}
        provider={provider}
        enabled={editMode}
      />
      {/* Owns editorMenuStore.isTextSelectionMenuOpen off the editor hot path. */}
      <MenuVisibilityBridge
        editor={editor}
        provider={provider}
        enabled={editMode}
      />
      {/* Shows the conflict resolution modal when the collab status
          is `conflict`. Mounted at all times so the modal can pop up
          without a remount. */}
      <CollabConflictController noteId={noteId} />
      {/* Offers the saved-vs-live choice when a newer server version exists
          than the live / offline / draft base the editor is about to use. */}
      <SavedVersionChoiceController noteId={noteId} note={note} />
    </>
  );
};

/** Public entry point: wraps NoteEditorCoreInner in a DialogProvider for useDialog() descendants. */
export const NoteEditorCore: React.FC<NoteEditorCoreProps> = (props) => {
  return (
    <DialogProvider>
      <NoteEditorCoreInner {...props} />
    </DialogProvider>
  );
};

// imageLinkToBlock lives in editorFormatUtils.ts; markdownToProsemirror
// is imported from src/utils/converters/toProsemirror/markdownToProsemirror.
