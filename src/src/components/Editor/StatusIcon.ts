// Inline status icons for Confluence/Jira-style emoticon tokens:
//
//   (-)  -> remove / minus
//   (x)  -> cancel / cross
//   (/)  -> check / done
//   (i)  -> information
//
// The schema and markdown handlers live here (MUI-free) so parser tests
// stay light. The live editor swaps in an MUI-icon node view via
// `View/CustomStatusIcon.tsx`.

import { Node, mergeAttributes } from "@tiptap/core";
import type {
  JSONContent,
  MarkdownParseResult,
  MarkdownToken,
} from "@tiptap/core";

export const STATUS_ICON_NODE_NAME = "statusIcon";

export const STATUS_ICON_KINDS = ["remove", "cancel", "check", "info"] as const;
export type StatusIconKind = (typeof STATUS_ICON_KINDS)[number];

export interface SmartStatusIconRule {
  token: string;
  kind: StatusIconKind;
}

/** Token-to-icon mapping shared by the input extension and markdown parser. */
export const SMART_STATUS_ICON_RULES: readonly SmartStatusIconRule[] = [
  { token: "(-)", kind: "remove" },
  { token: "(x)", kind: "cancel" },
  { token: "(/)", kind: "check" },
  { token: "(i)", kind: "info" },
];

const STATUS_ICON_TOKEN_BY_KIND: Record<StatusIconKind, string> =
  Object.fromEntries(
    SMART_STATUS_ICON_RULES.map((rule) => [rule.kind, rule.token]),
  ) as Record<StatusIconKind, string>;

const STATUS_ICON_KIND_BY_TOKEN: Record<string, StatusIconKind> =
  Object.fromEntries(
    SMART_STATUS_ICON_RULES.map((rule) => [rule.token, rule.kind]),
  ) as Record<string, StatusIconKind>;

export const normalizeStatusIconKind = (value: unknown): StatusIconKind => {
  const kind = String(value ?? "");
  return STATUS_ICON_KINDS.includes(kind as StatusIconKind)
    ? (kind as StatusIconKind)
    : "info";
};

export const statusIconToken = (kind: unknown): string =>
  STATUS_ICON_TOKEN_BY_KIND[normalizeStatusIconKind(kind)];

/** Matches one status token at the very start of a markdown string. */
export const STATUS_ICON_TOKEN_AT_START_PATTERN = /^\((?:-|x|\/|i)\)/;

export const matchStatusIconToken = (
  source: string,
): SmartStatusIconRule | null => {
  const match = STATUS_ICON_TOKEN_AT_START_PATTERN.exec(source);
  if (!match) return null;
  const kind = STATUS_ICON_KIND_BY_TOKEN[match[0]];
  return kind ? { token: match[0], kind } : null;
};

/** Earliest index of any status token in a markdown string, or -1. */
export const findStatusIconTokenIndex = (source: string): number => {
  const match = /\((?:-|x|\/|i)\)/.exec(source);
  return match?.index ?? -1;
};

export const StatusIcon = Node.create({
  name: STATUS_ICON_NODE_NAME,

  inline: true,
  group: "inline",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      kind: {
        default: "info",
        parseHTML: (element: HTMLElement) =>
          normalizeStatusIconKind(element.getAttribute("data-status-icon")),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-status-icon]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const kind = normalizeStatusIconKind(node.attrs.kind);
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-status-icon": kind,
        class: `status-icon status-icon-${kind}`,
      }),
      statusIconToken(kind),
    ];
  },

  markdownTokenName: "statusIcon",

  markdownTokenizer: {
    name: "statusIcon",
    level: "inline" as const,
    start: findStatusIconTokenIndex,
    tokenize: (src: string) => {
      const match = matchStatusIconToken(src);
      if (!match) return undefined;
      return {
        type: "statusIcon",
        raw: match.token,
        kind: match.kind,
      };
    },
  },

  parseMarkdown: (token: MarkdownToken): MarkdownParseResult => {
    const parsed = matchStatusIconToken(String(token.raw ?? ""));
    const kind = normalizeStatusIconKind(token.kind ?? parsed?.kind);
    return {
      type: STATUS_ICON_NODE_NAME,
      attrs: { kind },
    } as JSONContent;
  },

  renderMarkdown: (node: JSONContent) =>
    statusIconToken(node.attrs?.kind),
});
