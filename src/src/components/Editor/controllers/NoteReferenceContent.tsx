import { useEffect, useMemo, useRef } from "react";
import { Box } from "@mui/material";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Youtube } from "@tiptap/extension-youtube";
import { Twitch } from "@tiptap/extension-twitch";
import { TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Highlight } from "@tiptap/extension-highlight";
import {
  DetailsContent,
  DetailsSummary,
} from "@tiptap/extension-details";
import { ThemedEditorBox } from "../ThemedEditorBox";
import { CustomHardBreak } from "../CustomHardBreak";
import { CustomLink } from "../View/CustomLink";
import { CustomImage } from "../View/CustomImage";
import { CustomSvgLink } from "../View/CustomSvgLink";
import { CustomDetails } from "../CustomDetails";
import { CustomHtml } from "../CustomHtml";
import { CustomMathematics } from "../CustomMathematics";
import { CustomCodeBlock } from "../View/CustomCodeBlock";
import { TableWithControls } from "../TableControlls/TableControlls";
import { UploadAttachmentNode } from "../ImagePasteExtension";
import { NoteReference } from "../NoteReference";
import { lowlight } from "../lowlight";
import { registerNoteReferenceMenuResolver } from "../noteReferenceContextMenu";

/**
 * Read-only rich rendering of a referenced note's markdown.
 *
 * A normal `generateHTML()` dump cannot support the editor's interactive
 * node views: code blocks lose their copy button, tables lose their
 * controls, and the referenced text cannot be selected because the
 * outer atom node view owns the DOM selection. Instead, render the
 * referenced markdown in a real (but non-editable) TipTap instance so
 * every component behaves exactly like it does inside a note.
 *
 * The linked content sits inside the outer editor's atom node view, so
 * mouse events and ProseMirror's document-level `selectionchange`
 * handler are isolated by the wrapper below. Without that isolation the
 * outer editor rewrites the browser selection to an atom selection,
 * which is what made the linked text impossible to select.
 */
export function NoteReferenceContent({
  markdown,
  noteId,
}: {
  markdown: string;
  /** Target note id; lets the context menu copy references to this note. */
  noteId?: string;
}) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const lastMarkdownRef = useRef<string | null>(markdown);

  // Build once per mounted reference. These are the rendering extensions
  // from the note editor that matter for read-only content; editing-only
  // extensions (collaboration, caret, slash menu, placeholders, ...)
  // would either not work standalone or would add useless weight.
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        codeBlock: false,
        dropcursor: false,
        undoRedo: false,
        link: false,
        hardBreak: false,
      }),
      CustomHardBreak,
      CustomLink.configure({ openOnClick: true }),
      // Keep embedded reference tokens as inert tokens, not recursive
      // note views that would fetch the *parent* note's references again.
      NoteReference,
      CustomCodeBlock.configure({ lowlight, defaultLanguage: "plaintext" }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Youtube.configure({ inline: false, width: 480, height: 320 }),
      Twitch.configure({
        inline: false,
        width: 480,
        height: 320,
        parent: window.location.hostname,
      }),
      UploadAttachmentNode,
      CustomImage,
      CustomSvgLink,
      CustomDetails,
      DetailsSummary,
      DetailsContent,
      ...CustomHtml,
      TableCell,
      TableRow,
      TableHeader,
      TableWithControls.configure({ resizable: false }),
      Highlight,
      CustomMathematics,
      Markdown,
    ],
    [],
  );

  const editor = useEditor({
    extensions,
    content: markdown,
    contentType: "markdown",
    editable: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        spellcheck: "false",
      },
    },
  });

  // The referenced content arrives asynchronously (or changes when the
  // reference is edited), so keep the nested document in sync without
  // re-creating the editor.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (lastMarkdownRef.current === markdown) return;
    lastMarkdownRef.current = markdown;
    editor.commands.setContent(markdown, { contentType: "markdown" });
  }, [editor, markdown]);

  // Let the right-click menu resolve section references against this
  // embedded note's document instead of the active (outer) note.
  useEffect(() => {
    const element = contentRef.current;
    if (!element || !noteId) return;
    return registerNoteReferenceMenuResolver(element, (event) => {
      if (!editor || editor.isDestroyed) return null;
      const hit = editor.view.posAtCoords({
        left: event.clientX,
        top: event.clientY,
      });
      return {
        noteId,
        doc: editor.state.doc,
        pos: hit?.pos ?? 0,
      };
    });
  }, [editor, noteId]);

  // Isolate the linked content from the surrounding ProseMirror view.
  //
  // - Stopping `mousedown`/`dblclick` in the capture phase keeps both the
  //   nested and the outer ProseMirror mouse handlers out of the way.
  //   Native text selection and clicks on the copy buttons still work.
  // - ProseMirror listens for `selectionchange` on the document. If the
  //   outer editor sees a native selection inside this node, it maps it
  //   back to an atom selection and clears it. Stop that notification at
  //   the document's capture phase whenever the live selection is inside
  //   this subtree.
  useEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    const doc = element.ownerDocument;

    const stopMouseHandling = (event: Event) => {
      event.stopPropagation();
    };

    const isInside = (node: Node | null) =>
      !!node && (node === element || element.contains(node));

    const stopOuterSelectionSync = (event: Event) => {
      const selection = doc.getSelection();
      if (!selection || selection.rangeCount === 0) return;
      if (
        isInside(selection.anchorNode) ||
        isInside(selection.focusNode)
      ) {
        event.stopImmediatePropagation();
      }
    };

    element.addEventListener("mousedown", stopMouseHandling, true);
    element.addEventListener("dblclick", stopMouseHandling, true);
    doc.addEventListener("selectionchange", stopOuterSelectionSync, true);

    return () => {
      element.removeEventListener("mousedown", stopMouseHandling, true);
      element.removeEventListener("dblclick", stopMouseHandling, true);
      doc.removeEventListener("selectionchange", stopOuterSelectionSync, true);
    };
  }, []);

  return (
    <Box
      ref={contentRef}
      data-testid="note-reference-rendered-content"
      sx={{
        // `contenteditable=false` does not disable selection, but some
        // browser/theme resets do. Be explicit for the linked content.
        userSelect: "text",
        "& .ProseMirror": {
          // The surrounding note already supplies the visual gutter; a
          // second editor gutter would double-indent the linked content.
          paddingLeft: 0,
          paddingRight: 0,
        },
        "& > .tiptap": {
          my: 0,
          mr: 0,
        },
      }}
    >
      <ThemedEditorBox editor={editor}>
        <EditorContent editor={editor} className="tiptap" />
      </ThemedEditorBox>
    </Box>
  );
}
