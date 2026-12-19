// Mermaid is *not* a node type of its own: it is a regular `codeBlock`
// node with `language: "mermaid"`, so it round-trips through markdown as a
// plain fenced code block:
//
//   ```mermaid
//   flowchart TD
//       A --> B
//   ```
//
// Everything that needs to recognise or create such a block shares this
// module so the slash command, the formatting rail and the code-block node
// view can never disagree on the language tag or the starter templates.

import type { Editor } from "@tiptap/core";

/** Language tag stored on the `codeBlock` node and in the markdown fence. */
export const MERMAID_LANGUAGE = "mermaid";

export interface MermaidDiagramExample {
  /** Canonical value accepted by the `/mermaid` argument. */
  value: string;
  /** Human-readable name shown in the autocomplete menu. */
  label: string;
  /** Short description shown in the autocomplete menu. */
  description: string;
  /** Valid Mermaid starter diagram for this type. */
  template: string;
}

/**
 * Starter examples inserted by `/mermaid` and the formatting-rail button.
 * Each one is small enough to stay readable while the user rewrites it,
 * but already valid Mermaid so the live preview renders immediately.
 */
export const MERMAID_DIAGRAM_EXAMPLES: readonly MermaidDiagramExample[] = [
  {
    value: "flowchart",
    label: "Flowchart",
    description: "Process flow with decisions",
    template: [
      "flowchart TD",
      "    A[Start] --> B{Decision}",
      "    B -->|Yes| C[Do the thing]",
      "    B -->|No| D[Try again]",
    ].join("\n"),
  },
  {
    value: "sequence",
    label: "Sequence diagram",
    description: "Messages between participants over time",
    template: [
      "sequenceDiagram",
      "    participant User",
      "    participant App",
      "    participant Server",
      "    User->>App: Request",
      "    App->>Server: Fetch data",
      "    Server-->>App: Response",
      "    App-->>User: Render result",
    ].join("\n"),
  },
  {
    value: "class",
    label: "Class diagram",
    description: "Classes, attributes, and relationships",
    template: [
      "classDiagram",
      "    class Animal {",
      "        +String name",
      "        +eat()",
      "    }",
      "    class Dog {",
      "        +bark()",
      "    }",
      "    Animal <|-- Dog",
    ].join("\n"),
  },
  {
    value: "state",
    label: "State diagram",
    description: "States and transitions",
    template: [
      "stateDiagram-v2",
      "    [*] --> Idle",
      "    Idle --> Loading: fetch",
      "    Loading --> Success: resolve",
      "    Loading --> Error: reject",
      "    Success --> [*]",
      "    Error --> Idle: retry",
    ].join("\n"),
  },
  {
    value: "er",
    label: "Entity relationship",
    description: "Entities, attributes, and relationships",
    template: [
      "erDiagram",
      "    CUSTOMER ||--o{ ORDER : places",
      "    ORDER ||--|{ LINE_ITEM : contains",
      "    CUSTOMER {",
      "        string name",
      "        string email",
      "    }",
      "    ORDER {",
      "        int id",
      "        date created_at",
      "    }",
    ].join("\n"),
  },
  {
    value: "gantt",
    label: "Gantt chart",
    description: "Project schedule with tasks and sections",
    template: [
      "gantt",
      "    title Project plan",
      "    dateFormat YYYY-MM-DD",
      "    section Discovery",
      "    Research :a1, 2024-01-01, 5d",
      "    Design :a2, after a1, 7d",
      "    section Build",
      "    Implementation :b1, after a2, 10d",
      "    Testing :b2, after b1, 5d",
    ].join("\n"),
  },
  {
    value: "pie",
    label: "Pie chart",
    description: "Proportional slices of a whole",
    template: [
      "pie title Browser share",
      '    "Chrome" : 65',
      '    "Firefox" : 20',
      '    "Safari" : 15',
    ].join("\n"),
  },
  {
    value: "journey",
    label: "User journey",
    description: "Steps and satisfaction across a flow",
    template: [
      "journey",
      "    title User onboarding",
      "    section Sign up",
      "      Visit page: 5: User",
      "      Create account: 3: User",
      "    section First use",
      "      Open dashboard: 4: User",
      "      Complete profile: 2: User",
    ].join("\n"),
  },
  {
    value: "gitgraph",
    label: "Git graph",
    description: "Commits, branches, and merges",
    template: [
      "gitGraph",
      "    commit",
      "    branch feature",
      "    checkout feature",
      "    commit",
      "    checkout main",
      "    merge feature",
    ].join("\n"),
  },
  {
    value: "mindmap",
    label: "Mind map",
    description: "Hierarchical ideas radiating from a root",
    template: [
      "mindmap",
      "  root((Project))",
      "    Planning",
      "      Goals",
      "      Timeline",
      "    Execution",
      "      Tasks",
      "      Reviews",
    ].join("\n"),
  },
  {
    value: "timeline",
    label: "Timeline",
    description: "Events arranged chronologically",
    template: [
      "timeline",
      "    title Release history",
      "    2023 : First release",
      "    2024 : Feature update",
      "    2025 : Major redesign",
    ].join("\n"),
  },
  {
    value: "quadrant",
    label: "Quadrant chart",
    description: "Items plotted across two axes",
    template: [
      "quadrantChart",
      "    title Feature priority",
      "    x-axis Low effort --> High effort",
      "    y-axis Low impact --> High impact",
      "    quadrant-1 Do first",
      "    quadrant-2 Plan",
      "    quadrant-3 Skip",
      "    quadrant-4 Delegate",
      "    Feature A: [0.3, 0.8]",
      "    Feature B: [0.7, 0.6]",
    ].join("\n"),
  },
  {
    value: "xychart",
    label: "XY chart",
    description: "Bar and line series on x/y axes",
    template: [
      "xychart-beta",
      '    title "Monthly revenue"',
      "    x-axis [Jan, Feb, Mar, Apr]",
      '    y-axis "Revenue (k)" 0 --> 100',
      "    bar [40, 55, 70, 85]",
      "    line [40, 55, 70, 85]",
    ].join("\n"),
  },
  {
    value: "sankey",
    label: "Sankey diagram",
    description: "Flow quantities between nodes",
    template: [
      "sankey-beta",
      "    Source,Target,10",
      "    Source,Other,5",
      "    Target,Sink,8",
    ].join("\n"),
  },
  {
    value: "requirement",
    label: "Requirement diagram",
    description: "Requirements, elements, and verification",
    template: [
      "requirementDiagram",
      "    requirement Login {",
      "        id: 1",
      "        text: User must log in",
      "        risk: low",
      "        verifymethod: test",
      "    }",
      "    element WebApp {",
      "        type: web application",
      "    }",
      "    WebApp - satisfies -> Login",
    ].join("\n"),
  },
  {
    value: "block",
    label: "Block diagram",
    description: "Blocks arranged in columns with connections",
    template: [
      "block-beta",
      "    columns 3",
      '    a["Input"] b["Process"] c["Output"]',
      "    a --> b",
      "    b --> c",
    ].join("\n"),
  },
  {
    value: "architecture",
    label: "Architecture diagram",
    description: "Services and groups in a system",
    template: [
      "architecture-beta",
      "    group api(cloud)[API]",
      "    service web(server)[Web] in api",
      "    service db(database)[Database] in api",
      "    web:R -- L:db",
    ].join("\n"),
  },
  {
    value: "kanban",
    label: "Kanban board",
    description: "Tasks grouped into columns",
    template: [
      "kanban",
      "    Todo",
      "        [Write docs]",
      "    Doing",
      "        [Build feature]",
      "    Done",
      "        [Ship release]",
    ].join("\n"),
  },
  {
    value: "radar",
    label: "Radar chart",
    description: "Options compared across axes",
    template: [
      "radar-beta",
      '    axis a["Speed"], b["Quality"], c["Cost"]',
      '    curve one["Option A"]{3, 4, 2}',
      '    curve two["Option B"]{2, 3, 4}',
    ].join("\n"),
  },
  {
    value: "treemap",
    label: "Treemap",
    description: "Nested proportional rectangles",
    template: [
      "treemap-beta",
      '"Root"',
      '    "Branch A"',
      '        "Leaf 1": 10',
      '        "Leaf 2": 20',
      '    "Branch B"',
      '        "Leaf 3": 30',
    ].join("\n"),
  },
  {
    value: "packet",
    label: "Packet diagram",
    description: "Bit fields of a network packet",
    template: [
      "packet-beta",
      '    0-15: "Source Port"',
      '    16-31: "Destination Port"',
      '    32-63: "Sequence Number"',
    ].join("\n"),
  },
];

/**
 * Starter flowchart inserted when no diagram type is supplied. Kept as a
 * named export for callers (and tests) that only need the default.
 */
export const MERMAID_TEMPLATE = MERMAID_DIAGRAM_EXAMPLES[0].template;

/** Normalises user input so aliases like `sequenceDiagram` still match. */
const normalizeDiagramType = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

const MERMAID_DIAGRAM_ALIASES: Readonly<Record<string, string>> = {
  flow: "flowchart",
  graph: "flowchart",
  flowchart: "flowchart",
  sequence: "sequence",
  sequencediagram: "sequence",
  class: "class",
  classdiagram: "class",
  state: "state",
  statediagram: "state",
  statediagramv2: "state",
  er: "er",
  erdiagram: "er",
  entityrelationship: "er",
  gantt: "gantt",
  pie: "pie",
  journey: "journey",
  userjourney: "journey",
  gitgraph: "gitgraph",
  mindmap: "mindmap",
  timeline: "timeline",
  quadrant: "quadrant",
  quadrantchart: "quadrant",
  xychart: "xychart",
  xychartbeta: "xychart",
  sankey: "sankey",
  sankeybeta: "sankey",
  requirement: "requirement",
  requirementdiagram: "requirement",
  block: "block",
  blockbeta: "block",
  architecture: "architecture",
  architecturebeta: "architecture",
  kanban: "kanban",
  radar: "radar",
  radarbeta: "radar",
  treemap: "treemap",
  treemapbeta: "treemap",
  packet: "packet",
  packetbeta: "packet",
};

const MERMAID_TEMPLATE_BY_TYPE = new Map(
  MERMAID_DIAGRAM_EXAMPLES.map((example) => [example.value, example.template]),
);

/**
 * Resolves a user-supplied diagram type or alias to a canonical example
 * type. Unknown or empty values fall back to `flowchart`.
 */
export const resolveMermaidDiagramType = (
  input: string | null | undefined,
): string => {
  if (!input) {
    return "flowchart";
  }
  return MERMAID_DIAGRAM_ALIASES[normalizeDiagramType(input)] ?? "flowchart";
};

/** Returns the starter template for a diagram type (default: flowchart). */
export const getMermaidTemplate = (
  diagramType?: string | null,
): string => {
  const type = resolveMermaidDiagramType(diagramType);
  return MERMAID_TEMPLATE_BY_TYPE.get(type) ?? MERMAID_TEMPLATE;
};

/** True when a `codeBlock` node holds a Mermaid diagram rather than code. */
export const isMermaidLanguage = (
  language: string | null | undefined,
): boolean =>
  typeof language === "string" &&
  language.trim().toLowerCase() === MERMAID_LANGUAGE;

/**
 * Inserts a Mermaid code block at the current selection, pre-filled with
 * the starter template for `diagramType` (defaults to a flowchart).
 *
 * Callers that replace a slash query first clear that line, so this only
 * has to place the block.
 */
export const insertMermaidBlock = (
  editor: Editor,
  diagramType?: string | null,
): void => {
  const block = {
    type: "codeBlock",
    attrs: { language: MERMAID_LANGUAGE },
    content: [{ type: "text", text: getMermaidTemplate(diagramType) }],
  };

  // Inserting a code block while the caret already sits inside one would
  // nest a code block in a code block (impossible) or dump the template as
  // text. Place the diagram as a sibling right after the current block
  // instead.
  if (editor.isActive("codeBlock")) {
    const { $from } = editor.state.selection;
    let depth = $from.depth;
    while (depth > 0 && $from.node(depth).type.name !== "codeBlock") {
      depth -= 1;
    }
    if (depth > 0) {
      editor
        .chain()
        .focus()
        .insertContentAt($from.after(depth), block)
        .run();
      return;
    }
  }

  editor.chain().focus().insertContent(block).run();
};
