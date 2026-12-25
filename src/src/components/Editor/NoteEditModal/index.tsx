import { Dialog, DialogContent, DialogTitle, IconButton, TextField } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useEffect, useState } from "react";
import { useThemeStore } from "../../../zustand/useThemeStore";
import { M3 } from "../../../statics";
import "katex/dist/katex.min.css";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { EditorBubbleMenu } from "../BubbleMenus/EditorBubbleMenu";
import { EditorStaticMenu } from "../EditorStaticMenu";
import { HoldKeyActionBar } from "../../HoldKeyActionBar";
import { ThemedEditorBox } from "../ThemedEditorBox";
import "../../../styles/tiptap.css";
import { createNoteEditorExtensions, noteEditorProps } from "./noteEditorExtensions";
import { NoteMarkdownBridge } from "./NoteMarkdownBridge";

export interface NoteEditorModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  content: string;
  onSave: (title: string, content: string) => void;
}

export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({
  open,
  onClose,
  title,
  content,
  onSave,
}) => {
  const { theme } = useThemeStore();
  const [isSourceMode, setIsSourceMode] = useState(false);
  const [sourceValue, setSourceValue] = useState("");

  const editor = useEditor({
    extensions: createNoteEditorExtensions(),
    content:
      '# Markdown Test\n\nClick **"Parse Markdown"** to load content from the left panel.',
    contentType: "markdown",
    editorProps: noteEditorProps,
  });

  const isEditable = useEditorState({
    editor,
    selector: (context) => context.editor.isEditable,
  });

  const markdownBridge = new NoteMarkdownBridge(editor);

  useEffect(() => {
    new NoteMarkdownBridge(editor).parseAndSet(content);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);

  const parseAndSetMarkdown = () => {
    markdownBridge.parseAndSet(content);
  };

  const getEditorAsMarkdown = () => markdownBridge.getMarkdown();

  const toggleSourceMode = () => {
    if (!editor) {
      return;
    }

    if (!isSourceMode) {
      setSourceValue(editor.getMarkdown());
      setIsSourceMode(true);
      return;
    }

    const nextMarkdown = sourceValue;
    setIsSourceMode(false);
    // Defer setContent until after the source/rich view switch commits.
    // This avoids React flushSync lifecycle conflicts from synchronous node-view updates.
    queueMicrotask(() => {
      if (editor.isDestroyed) {
        return;
      }
      editor.commands.setContent(nextMarkdown, { contentType: "markdown" });
    });
  };

  return (
    <Dialog
      open={open}
      onClose={(_event, reason) => {
        // In source mode Escape is reserved for the hold-to-exit
        // gesture, so stop MUI from closing the dialog on a tap.
        if (reason === "escapeKeyDown" && isSourceMode) return;
        onClose();
      }}
      maxWidth="md"
      sx={{ color: theme.palette.text.primary }}
      fullWidth
    >
      <DialogTitle
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: theme.palette.background.paper,
          padding: M3,
        }}
      >
        {title}
        <IconButton
          onClick={() => {
            onClose();
          }}
          size="small"
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent
        sx={{
          backgroundColor: theme.palette.background.default,
          minHeight: "40vh",
          // display: 'flex',
        }}
      >
        <div className="markdown-parser-demo">
          <div className="control-group">
            <div className="button-group">
              <button
                type="button"
                onClick={parseAndSetMarkdown}
                disabled={!editor || !content.trim()}
              >
                Parse Markdown →
              </button>

              <button
                type="button"
                onClick={() => {
                  if (editor) {
                    const markdown = getEditorAsMarkdown();
                    onSave(title, markdown);
                  }
                }}
              >
                ← Extract Markdown
              </button>
            </div>
          </div>

          <div className="split">
            <div className="input-panel">
              <div className="panel-label">Markdown Input</div>
              <textarea
                className="markdown-input"
                value={content}
                onChange={(e) => {}}
                placeholder="Enter markdown here..."
              />
              <div className="control-group">
                <div className="button-group">
                  <button
                    onClick={() =>
                      editor.chain().focus().toggleCodeBlock().run()
                    }
                    className={editor.isActive("codeBlock") ? "is-active" : ""}
                  >
                    Toggle code block
                  </button>
                  <button
                    onClick={() => editor.chain().focus().setCodeBlock().run()}
                    disabled={editor.isActive("codeBlock")}
                  >
                    Set code block
                  </button>
                </div>
              </div>
            </div>

            <div className="editor-panel">
              <div className="panel-label">Tiptap Editor</div>
              <div className="editor-container">
                {editor ? (
                  <>
                    <EditorStaticMenu
                      editor={editor}
                      isSourceMode={isSourceMode}
                      onToggleSourceMode={toggleSourceMode}
                    />
                    <EditorBubbleMenu
                      editor={editor}
                      enabled={isEditable && !isSourceMode}
                    />

                    {!isSourceMode && (
                      <ThemedEditorBox editor={editor}>
                        <EditorContent editor={editor} className="tiptap" />
                      </ThemedEditorBox>
                    )}
                    {isSourceMode && (
                      <TextField
                        multiline
                        minRows={16}
                        fullWidth
                        value={sourceValue}
                        onChange={(
                          event: React.ChangeEvent<HTMLInputElement>,
                        ) => setSourceValue(event.target.value)}
                        placeholder="Edit markdown source"
                      />
                    )}
                  </>
                ) : (
                  <div>Loading editor…</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>

      <HoldKeyActionBar
        active={isSourceMode}
        actions={[
          {
            key: "Escape",
            keyLabel: "ESC",
            label: "exit source mode",
            onTrigger: toggleSourceMode,
          },
        ]}
      />
    </Dialog>
  );
};
