import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  type Theme,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useEffect, useRef } from "react";
import { useThemeStore } from "../../zustand/useThemeStore";
import { M1, M2, M3, M4 } from "../../statics";
import "katex/dist/katex.min.css";

import { createBlockMarkdownSpec, Node } from "@tiptap/core";
// import {
//   Details,
//   DetailsContent,
//   DetailsSummary,
// } from '@tiptap/extension-details';
import { Highlight } from "@tiptap/extension-highlight";
import { Image } from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { CustomMathematics } from "./CustomMathematics";
import { Mention } from "@tiptap/extension-mention";
import {
  Table,
  TableCell,
  TableHeader,
  TableKit,
  TableRow,
} from "@tiptap/extension-table";
import { Twitch } from "@tiptap/extension-twitch";
import { Youtube } from "@tiptap/extension-youtube";
import { Markdown } from "@tiptap/markdown";
import {
  EditorContent,
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  useEditorState,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import React, { useState } from "react";
import useInfoStore, { SnackbarUpdateImpl } from "../../zustand/InfoStore";
import { EditorBubbleMenu } from "./BubbleMenus/EditorBubbleMenu";
import { EditorStaticMenu } from "./EditorStaticMenu";
import { HoldKeyActionBar } from "../HoldKeyActionBar";
import { ThemedEditorBox } from "./ThemedEditorBox";
import { CustomHtml } from "./CustomHtml";
import { CustomHardBreak } from "./CustomHardBreak";
import { CustomDetails } from "./CustomDetails";
import { CustomBlockquote } from "./View/CustomBlockquote";
import { DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import { CellSelection } from "@tiptap/pm/tables";
import "../../styles/tiptap.css";
import { TableWithControls } from "./TableControlls/TableControlls";

// codeblock extension + shared lowlight instance
import { CustomCodeBlock } from "./View/CustomCodeBlock";
import { lowlight } from "./lowlight";
import { handleCodeBlockTabKey } from "./codeBlockTabKey";
import { handleTableBackspaceKey } from "./tableBackspaceKey";

// Custom React component for demonstration
const CustomReactComponent = ({ node }: any) => {
  return (
    <NodeViewWrapper className="custom-react-node">
      <div
        style={{
          border: "2px solid #3b82f6",
          borderRadius: "8px",
          padding: "16px",
          margin: "8px 0",
          backgroundColor: "#eff6ff",
        }}
      >
        <h4 style={{ margin: "0 0 8px 0", color: "#1e40af" }}>
          Custom React Component
        </h4>
        <p style={{ margin: 0, color: "#374151" }}>
          {node.attrs.content || "This is a custom React node view!"}
        </p>
        <div>
          <NodeViewContent />
        </div>
      </div>
    </NodeViewWrapper>
  );
};

// Custom node extension with React node view
const CustomReactNode = Node.create({
  name: "customReactNode",

  group: "block",

  content: "block+",

  addAttributes() {
    return {
      content: {
        default: "This is a custom React node view!",
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-type="custom-react-node"]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-type": "custom-react-node", ...HTMLAttributes }, 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CustomReactComponent);
  },

  markdownTokenName: "customReactNode",

  ...createBlockMarkdownSpec({
    nodeName: "customReactNode",
    name: "react",
  }),
});

interface NoteEditorModalProps {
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
  const { setMessage } = useInfoStore();
  const [isSourceMode, setIsSourceMode] = useState(false);
  const [sourceValue, setSourceValue] = useState("");
  const [showBubbleMenu, setShowBubbleMenu] = useState(true);

  useEffect(() => {
    parseAndSetMarkdown();
  }, [content]);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        dropcursor: {},
        hardBreak: false,
        blockquote: false,
      }),
      CustomHardBreak,
      CustomBlockquote,
      CustomCodeBlock.configure({ lowlight, defaultLanguage: "plaintext" }),
      // Details,
      // DetailsSummary,
      // DetailsContent,
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Youtube.configure({
        inline: false,
        width: 480,
        height: 320,
      }),
      Twitch.configure({
        inline: false,
        width: 480,
        height: 320,
        parent: window.location.hostname,
      }),
      Image,
      //Table,
      CustomDetails,
      DetailsSummary,
      DetailsContent,
      ...CustomHtml,
      TableRow,
      TableCell,
      TableHeader,
      TableWithControls.configure({
        resizable: false,
      }),
      Highlight,
      CustomMathematics,
      CustomReactNode,

      Markdown,
    ],
    content:
      '# Markdown Test\n\nClick **"Parse Markdown"** to load content from the left panel.',
    contentType: "markdown",
    editorProps: {
      attributes: {
        // Native checking cannot handle a second language; the note
        // page's opt-in checker is the only one used.
        spellcheck: "false",
      },
      handleKeyDown(view, event) {
        // Delete an empty table / empty row when Backspace fires in
        // its first cell; otherwise fall through to the codeBlock
        // Tab handling below.
        if (handleTableBackspaceKey(view, event)) return true;
        // Indent / outdent inside a codeBlock. Reads the selection
        // ancestry straight from `view.state` -- see the comment on
        // `codeBlockTabKey.ts` for why the previous
        // `editor?.isActive(...)` gate never fired.
        return handleCodeBlockTabKey(view, event);
      },
    },
  });

  const isEditable = useEditorState({
    editor,
    selector: (context) => context.editor.isEditable,
  });

  const parseAndSetMarkdown = () => {
    if (!editor || !editor.markdown) {
      setMessage(
        new SnackbarUpdateImpl(
          "Editor or MarkdownManager not available",
          "error",
        ),
      );
      return;
    }

    try {
      editor.commands.setContent(content, { contentType: "markdown" });
    } catch (err) {
      console.error(err);
      setMessage(
        new SnackbarUpdateImpl(
          `Error parsing markdown: ${
            err instanceof Error ? err.message : String(err)
          }`,
          "error",
        ),
      );
    }
  };

  const getEditorAsMarkdown = () => {
    if (!editor) {
      return "";
    }

    try {
      return editor.getMarkdown();
    } catch {
      return editor.getText();
    }
  };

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
