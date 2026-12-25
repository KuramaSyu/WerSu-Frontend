import type { SlashCommand } from "../slashCommandTypes";
import { SUPPORTED_LANGUAGES, lowlight } from "../lowlight";
import {
  MERMAID_DIAGRAM_EXAMPLES,
  insertMermaidBlock,
} from "../mermaid/mermaidBlock";
import {
  CALLOUT_KINDS,
  CALLOUT_LABELS,
  DEFAULT_CALLOUT_VARIANT,
  normalizeCalloutKind,
} from "../CustomBlockquote";
import { clearSlashCommand, clearSlashLine } from "./slashCommandDocument";

export const builtInSlashCommands: SlashCommand[] = [
  {
    id: "table",
    label: "Table",
    keywords: ["table", "grid"],
    run: (editor) => {
      clearSlashLine(editor);
      editor
        .chain()
        .focus()
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
        .run();
    },
  },
  {
    id: "bullet-point",
    label: "Bullet list",
    keywords: ["bullet", "bullet-point", "list", "unordered"],
    run: (editor) => {
      clearSlashLine(editor);
      editor.chain().focus().toggleBulletList().run();
    },
  },
  {
    id: "enumerate",
    label: "Numbered list",
    keywords: ["enumerate", "numbered", "ordered", "list"],
    run: (editor) => {
      clearSlashLine(editor);
      editor.chain().focus().toggleOrderedList().run();
    },
  },
  {
    id: "heading-1",
    label: "Heading 1",
    keywords: ["heading", "h1", "title"],
    run: (editor) => {
      clearSlashLine(editor);
      editor.chain().focus().setHeading({ level: 1 }).run();
    },
  },
  {
    id: "heading-2",
    label: "Heading 2",
    keywords: ["heading", "h2", "subtitle"],
    run: (editor) => {
      clearSlashLine(editor);
      editor.chain().focus().setHeading({ level: 2 }).run();
    },
  },
  {
    id: "heading-3",
    label: "Heading 3",
    keywords: ["heading", "h3"],
    run: (editor) => {
      clearSlashLine(editor);
      editor.chain().focus().setHeading({ level: 3 }).run();
    },
  },
  {
    id: "codeblock",
    label: "Code block",
    keywords: ["code", "codeblock", "snippet"],
    arguments: [
      {
        name: "language",
        description: "Language used for syntax highlighting.",
        required: false,
        defaultValue: "plaintext",
        autocomplete: SUPPORTED_LANGUAGES.map((language) => ({
          value: language,
          label: language,
        })),
      },
    ],
    run: (editor, args) => {
      const requested = args?.value("language")?.trim().toLowerCase();
      // Fall back to plaintext for missing or unknown languages: an
      // unregistered language would make CodeBlockLowlight run the
      // expensive `highlightAuto` path on every render.
      const language =
        requested && lowlight.registered(requested)
          ? requested
          : "plaintext";
      clearSlashLine(editor);
      editor.chain().focus().setCodeBlock({ language }).run();
    },
  },
  {
    id: "mermaid",
    label: "Mermaid diagram",
    keywords: ["mermaid", "diagram", "flowchart", "graph", "chart", "sequence"],
    arguments: [
      {
        name: "type",
        description:
          "Diagram type. Defaults to flowchart; use flowchart, sequence, class, state, er, gantt, pie, journey, gitgraph, mindmap, timeline, quadrant, xychart, sankey, requirement, block, architecture, kanban, radar, treemap, or packet.",
        required: false,
        defaultValue: "flowchart",
        autocomplete: MERMAID_DIAGRAM_EXAMPLES.map((example) => ({
          value: example.value,
          label: example.label,
          description: example.description,
        })),
      },
    ],
    run: (editor, args) => {
      clearSlashLine(editor);
      // The diagram body is edited inside the block itself, where the
      // live preview renders next to the source.
      insertMermaidBlock(editor, args?.value("type"));
    },
  },
  {
    id: "details",
    label: "Details (collapsible)",
    keywords: ["details", "disclosure", "collapse", "expand", "summary"],
    run: (editor) => {
      clearSlashLine(editor);
      // Always insert a complete details node with both summary and
      // body. `setDetails()` would wrap the empty paragraph but leave
      // summary empty and content holding the slash query — not what
      // users want when invoking this command.
      editor
        .chain()
        .focus()
        .insertContent({
          type: "details",
          content: [
            {
              type: "detailsSummary",
              content: [{ type: "text", text: "Summary" }],
            },
            {
              type: "detailsContent",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Details content" }],
                },
              ],
            },
          ],
        })
        .run();
    },
  },
  {
    id: "quote",
    label: "Quote / callout",
    keywords: [
      "quote",
      "block",
      "blockquote",
      "block-quote",
      "callout",
      "admonition",
      "citation",
      "cite",
      ...CALLOUT_KINDS,
    ],
    arguments: [
      {
        name: "kind",
        description:
          "Callout kind. Defaults to quote; use note, info, tip, success, question, warning, failure, danger, bug, example, abstract, todo, or important.",
        required: false,
        defaultValue: "quote",
        autocomplete: CALLOUT_KINDS.map((kind) => ({
          value: kind,
          label: CALLOUT_LABELS[kind],
          description: `Insert a ${CALLOUT_LABELS[kind].toLowerCase()} callout`,
        })),
      },
      {
        name: "collapsible",
        description: "Make the callout collapsible. Choose yes or no.",
        required: false,
        defaultValue: "no",
        autocomplete: [
          { value: "no", label: "No", description: "Keep it open" },
          {
            value: "yes",
            label: "Yes",
            description: "Collapse it until clicked",
          },
        ],
        allowCustomValue: true,
      },
    ],
    run: (editor, args) => {
      const requested = args?.value("kind")?.trim();
      const kind = normalizeCalloutKind(requested) ?? "quote";
      const collapsible = /^(?:y|yes|true|1|on)$/i.test(
        args?.value("collapsible")?.trim() ?? "",
      );
      clearSlashLine(editor);
      editor
        .chain()
        .focus()
        .setBlockquote()
        .updateAttributes("blockquote", {
          callout: kind,
          calloutTitle: "",
          calloutFold: collapsible ? "closed" : "none",
          calloutVariant: DEFAULT_CALLOUT_VARIANT,
          calloutLabel: kind,
        })
        .run();
    },
  },
  {
    id: "divider",
    label: "Horizontal bar",
    keywords: [
      "bar",
      "dash",
      "divider",
      "horizontal",
      "rule",
      "hr",
      "line",
      "separator",
    ],
    run: (editor) => {
      clearSlashLine(editor);
      editor.chain().focus().setHorizontalRule().run();
    },
  },
  {
    id: "bold",
    label: "Bold",
    keywords: ["bold", "strong", "**"],
    getCommandName: (editor) =>
      editor.isActive("bold") ? "/bold off" : "/bold",
    run: (editor) => {
      const wasActive = editor.isActive("bold");
      clearSlashCommand(editor);
      if (wasActive) {
        editor.chain().focus().unsetBold().run();
      } else {
        editor.chain().focus().setBold().run();
      }
    },
  },
  {
    id: "italic",
    label: "Italic",
    keywords: ["italic", "emphasis", "em", "*"],
    getCommandName: (editor) =>
      editor.isActive("italic") ? "/italic off" : "/italic",
    run: (editor) => {
      const wasActive = editor.isActive("italic");
      clearSlashCommand(editor);
      if (wasActive) {
        editor.chain().focus().unsetItalic().run();
      } else {
        editor.chain().focus().setItalic().run();
      }
    },
  },
  {
    id: "strike",
    label: "Strikethrough",
    keywords: ["strike", "strikethrough", "deleted", "~~"],
    getCommandName: (editor) =>
      editor.isActive("strike") ? "/strike off" : "/strike",
    run: (editor) => {
      const wasActive = editor.isActive("strike");
      clearSlashCommand(editor);
      if (wasActive) {
        editor.chain().focus().unsetStrike().run();
      } else {
        editor.chain().focus().setStrike().run();
      }
    },
  },
  {
    id: "mono",
    label: "Monospace text",
    keywords: [
      "mono",
      "monospace",
      "code",
      "inline-code",
      "inline",
      "`",
    ],
    getCommandName: (editor) =>
      editor.isActive("code") ? "/mono off" : "/mono",
    run: (editor) => {
      const wasActive = editor.isActive("code");
      clearSlashCommand(editor);
      if (wasActive) {
        editor.chain().focus().unsetCode().run();
      } else {
        editor.chain().focus().setCode().run();
      }
    },
  },
];

