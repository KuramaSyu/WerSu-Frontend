import { Highlight } from "@tiptap/extension-highlight";
import { Image } from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Mention } from "@tiptap/extension-mention";
import { TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Twitch } from "@tiptap/extension-twitch";
import { Youtube } from "@tiptap/extension-youtube";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import type { Extensions } from "@tiptap/core";
import { CustomMathematics } from "../CustomMathematics";
import { CustomHtml } from "../CustomHtml";
import { CustomHardBreak } from "../CustomHardBreak";
import { CustomDetails } from "../CustomDetails";
import { CustomBlockquote } from "../View/CustomBlockquote";
import { TableWithControls } from "../TableControlls/TableControlls";
import { CustomCodeBlock } from "../CodeBlock";
import { lowlight } from "../lowlight";
import { handleCodeBlockTabKey } from "../CodeBlock";
import { handleTableBackspaceKey } from "../tableBackspaceKey";
import { CustomReactNode } from "./CustomReactNode";

/** Static editor setup used by the modal editor. */
export function createNoteEditorExtensions(): Extensions {
  return [
    StarterKit.configure({
      codeBlock: false,
      dropcursor: {},
      hardBreak: false,
      blockquote: false,
    }),
    CustomHardBreak,
    CustomBlockquote,
    CustomCodeBlock.configure({ lowlight, defaultLanguage: "plaintext" }),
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
  ];
}

export const noteEditorProps = {
  attributes: {
    // Native checking cannot handle a second language; the note
    // page's opt-in checker is the only one used.
    spellcheck: "false",
  },
  handleKeyDown(view: Parameters<typeof handleTableBackspaceKey>[0], event: KeyboardEvent) {
    // Delete an empty table / empty row when Backspace fires in its first
    // cell; otherwise fall through to the codeBlock Tab handling below.
    if (handleTableBackspaceKey(view, event)) return true;
    // Indent / outdent inside a codeBlock. Reads the selection ancestry
    // straight from `view.state` -- see the comment on `codeBlockTabKey.ts`
    // for why the previous `editor?.isActive(...)` gate never fired.
    return handleCodeBlockTabKey(view, event);
  },
};
