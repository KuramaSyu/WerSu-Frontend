// Tier 1 tests for `SlashCommandMenu`'s `extraCommands` integration.
//
// Goal: prove that the parent can inject slash commands without
// touching the static command set, and that `clearSlashLine` is
// available for the dynamic commands to call.
//
// We never render the React component itself, so we mock
// `@mui/material` (it transitively pulls in
// `react-transition-group/TransitionGroupContext`, which Vitest's
// node resolver cannot handle). The mocked module also satisfies
// any accidental import the file makes under jsdom.
//
// `@vitest-environment jsdom` — Tiptap's `Editor` constructor
// reads `window` while building its initial document; running
// this suite under node throws "no window object available".

// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

vi.mock("@mui/material", () => ({
  List: ({ children }: { children?: ReactNode }) => <ul>{children}</ul>,
  ListItemButton: ({
    children,
    onMouseDown,
    onMouseEnter,
  }: {
    children?: ReactNode;
    onMouseDown?: () => void;
    onMouseEnter?: () => void;
  }) => (
    <li onMouseDown={onMouseDown} onMouseEnter={onMouseEnter}>
      {children}
    </li>
  ),
  ListItemText: ({
    primary,
    secondary,
  }: {
    primary?: ReactNode;
    secondary?: ReactNode;
  }) => (
    <span>
      {primary} {secondary}
    </span>
  ),
  ListSubheader: ({ children }: { children?: ReactNode }) => (
    <li>{children}</li>
  ),
  Paper: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Typography: ({ children }: { children?: ReactNode }) => (
    <span>{children}</span>
  ),
}));

vi.mock("react-dom/client", () => ({
  createRoot: () => ({ render: () => {}, unmount: () => {} }),
}));

import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from "@tiptap/extension-table";
import {
  SlashCommandComposerExtension,
  SlashMenuStateExtension,
  clearSlashCommandComposer,
  clearSlashLine,
  createSlashCommandArguments,
  getMatchingSlashCommands,
  getSlashCommandName,
  isSlashCommandContext,
  openSlashCommandComposer,
  setSlashMenuState,
  shouldHandleSlashMenuArrowKey,
  slashCommandComposerKey,
  slashMenuFloatingKey,
  slashMenuStateKey,
  type SlashCommand,
} from "./SlashCommandMenu";
import { CustomDetails } from "./CustomDetails";
import { CustomBlockquote } from "./CustomBlockquote";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { lowlight } from "./lowlight";
import { DetailsContent, DetailsSummary } from "@tiptap/extension-details";

function makeEditor(): Editor {
  // Build a minimal editor in node mode; the helpers we test only
  // operate on `editor.state.selection.$from`, which exists as soon
  // as the editor is constructed.
  return new Editor({
    extensions: [
      StarterKit,
      Table,
      TableRow,
      TableHeader,
      TableCell,
      CustomDetails,
      DetailsSummary,
      DetailsContent,
      SlashMenuStateExtension,
      SlashCommandComposerExtension,
    ],
  });
}

/** Editor with the app's callout-capable blockquote. */
function makeQuoteEditor(): Editor {
  return new Editor({
    extensions: [
      StarterKit.configure({ blockquote: false }),
      CustomBlockquote,
      SlashMenuStateExtension,
      SlashCommandComposerExtension,
    ],
  });
}

/** Editor with the real (lowlight-backed) code block used by the app. */
function makeCodeBlockEditor(): Editor {
  return new Editor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      CodeBlockLowlight.configure({ lowlight, defaultLanguage: "plaintext" }),
      SlashMenuStateExtension,
      SlashCommandComposerExtension,
    ],
  });
}

const getCodeBlockLanguage = (editor: Editor): string | undefined => {
  let language: string | undefined;
  editor.state.doc.descendants((node) => {
    if (node.type.name === "codeBlock") {
      language = node.attrs.language as string | undefined;
    }
  });
  return language;
};

describe("SlashCommandMenu — extraCommands", () => {
  it("concatenates built-ins and extras without deduping", () => {
    const editor = makeEditor();
    try {
      const extraRun = vi.fn();
      const extras: SlashCommand[] = [
        {
          id: "image",
          label: "Image / Attachment",
          keywords: ["upload", "image"],
          run: extraRun,
        },
      ];

      // Type the slash and verify both built-ins and extras match.
      editor.commands.setContent("<p>/</p>");
      editor.commands.focus("end");

      const matches = getMatchingSlashCommands(editor, extras);
      // every built-in still matches because empty query returns
      // score 0 for all; the extra also matches.
      expect(matches.length).toBeGreaterThan(1);
      expect(matches).toContainEqual(extras[0]);
    } finally {
      editor.destroy();
    }
  });

  it("scores extras against the typed query", () => {
    const editor = makeEditor();
    try {
      const extras: SlashCommand[] = [
        {
          id: "image",
          label: "Image / Attachment",
          keywords: ["upload"],
          run: () => {},
        },
      ];

      editor.commands.setContent("<p>/image</p>");
      editor.commands.focus("end");

      const matches = getMatchingSlashCommands(editor, extras);
      // the extras command's `id` exactly equals the query → 100 pts,
      // so it must be ranked first.
      expect(matches[0]).toBe(extras[0]);
    } finally {
      editor.destroy();
    }
  });

  it("clearSlashLine removes the slash paragraph content", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/image hello</p>");
      editor.commands.focus("end");

      clearSlashLine(editor);

      // The paragraph content (the typed slash + query) is gone;
      // the document still has the empty paragraph, so we don't
      // assert on doc.isEmpty.
      const text = editor.state.doc.textContent;
      expect(text).toBe("");
    } finally {
      editor.destroy();
    }
  });

  it("/details matches and inserts a details node when typed", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/details</p>");
      editor.commands.focus("end");

      const matches = getMatchingSlashCommands(editor);
      // id "details" matches query "details" exactly → score 100, top.
      expect(matches[0]?.id).toBe("details");

      matches[0]!.run(editor);

      // After running, the editor should contain a `details` node with
      // summary + content. The slash query "/details" must NOT leak into
      // either summary or content — both should have placeholder text.
      const json = JSON.stringify(editor.getJSON());
      expect(json).toContain('"type":"details"');
      expect(json).toContain('"type":"detailsSummary"');
      expect(json).toContain('"text":"Summary"');
      expect(json).toContain('"text":"Details content"');
      // Slash query must not survive in the doc.
      expect(editor.state.doc.textContent).not.toContain("/details");
    } finally {
      editor.destroy();
    }
  });
});

describe("SlashCommandMenu — command arguments", () => {
  it("shows required arguments in angle brackets and optional ones in brackets", () => {
    const editor = makeEditor();
    try {
      const codeblock = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "codeblock",
      );
      expect(codeblock).toBeDefined();
      expect(getSlashCommandName(editor, codeblock!)).toBe(
        "/codeblock [language]",
      );
    } finally {
      editor.destroy();
    }
  });

  it("exposes /quote (and /block) with an optional callout kind", () => {
    const editor = makeQuoteEditor();
    try {
      editor.commands.setContent("<p>/block</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      const quote = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "quote",
      );
      expect(quote).toBeDefined();
      expect(getSlashCommandName(editor, quote!)).toBe(
        "/quote [kind] [collapsible]",
      );
      expect(createSlashCommandArguments(quote!, {})).toMatchObject({
        raw: "quote no",
        tokens: ["quote", "no"],
        values: { kind: "quote", collapsible: "no" },
      });
    } finally {
      editor.destroy();
    }
  });

  it("creates an Obsidian callout of the requested kind", () => {
    const editor = makeQuoteEditor();
    try {
      editor.commands.setContent("<p>/quote</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      const command = getMatchingSlashCommands(editor)[0];
      expect(command?.id).toBe("quote");
      command!.run(
        editor,
        createSlashCommandArguments(command!, {
          kind: "warning",
          collapsible: "yes",
        }),
      );

      let attrs: Record<string, unknown> | undefined;
      editor.state.doc.descendants((node) => {
        if (node.type.name === "blockquote") {
          attrs = node.attrs;
        }
      });
      expect(attrs).toMatchObject({
        callout: "warning",
        calloutTitle: "",
        calloutFold: "closed",
        calloutVariant: "obsidian",
        calloutLabel: "warning",
      });
      expect(editor.state.doc.textContent).not.toContain("/quote");
    } finally {
      editor.destroy();
    }
  });

  it("defaults /quote to the quote callout kind", () => {
    const editor = makeQuoteEditor();
    try {
      editor.commands.setContent("<p>/quote</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      const command = getMatchingSlashCommands(editor)[0];
      command!.run(editor, createSlashCommandArguments(command!, {}));

      let callout: unknown;
      editor.state.doc.descendants((node) => {
        if (node.type.name === "blockquote") {
          callout = node.attrs.callout;
        }
      });
      expect(callout).toBe("quote");
    } finally {
      editor.destroy();
    }
  });

  it("applies argument defaults when no value was entered", () => {
    const editor = makeEditor();
    try {
      const codeblock = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "codeblock",
      )!;

      expect(createSlashCommandArguments(codeblock, {})).toMatchObject({
        raw: "plaintext",
        tokens: ["plaintext"],
        values: { language: "plaintext" },
      });
      expect(
        createSlashCommandArguments(codeblock, {
          language: "javascript",
        }).value("language"),
      ).toBe("javascript");
    } finally {
      editor.destroy();
    }
  });

  it("creates a code block with the requested language", () => {
    const editor = makeCodeBlockEditor();
    try {
      editor.commands.setContent("<p>/codeblock</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      const command = getMatchingSlashCommands(editor)[0];
      expect(command?.id).toBe("codeblock");
      command!.run(
        editor,
        createSlashCommandArguments(command!, { language: "javascript" }),
      );

      expect(getCodeBlockLanguage(editor)).toBe("javascript");
      expect(editor.state.doc.textContent).not.toContain("/codeblock");
    } finally {
      editor.destroy();
    }
  });

  it("defaults to plaintext without arguments", () => {
    const editor = makeCodeBlockEditor();
    try {
      editor.commands.setContent("<p>/codeblock</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      const command = getMatchingSlashCommands(editor)[0];
      command!.run(editor, createSlashCommandArguments(command!, {}));

      expect(getCodeBlockLanguage(editor)).toBe("plaintext");
    } finally {
      editor.destroy();
    }
  });

  it("falls back to plaintext for an unknown language", () => {
    const editor = makeCodeBlockEditor();
    try {
      editor.commands.setContent("<p>/codeblock</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      const command = getMatchingSlashCommands(editor)[0];
      command!.run(
        editor,
        createSlashCommandArguments(command!, {
          language: "not-a-language",
        }),
      );

      expect(getCodeBlockLanguage(editor)).toBe("plaintext");
    } finally {
      editor.destroy();
    }
  });

  it("opens the composer, completes the command name, and anchors the widget", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/codeb</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      const codeblock = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "codeblock",
      )!;
      expect(openSlashCommandComposer(editor, codeblock)).toBe(true);

      expect(editor.state.doc.textContent).toBe("/codeblock");
      expect(slashCommandComposerKey.getState(editor.state)).toMatchObject({
        from: 1,
        to: 11,
      });

      clearSlashCommandComposer(editor);
      expect(slashCommandComposerKey.getState(editor.state)).toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it("does not open the composer for commands without arguments", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/bold</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      const bold = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "bold",
      )!;
      expect(openSlashCommandComposer(editor, bold)).toBe(false);
      expect(slashCommandComposerKey.getState(editor.state)).toBeNull();
    } finally {
      editor.destroy();
    }
  });
});

describe("SlashCommandMenu — inline formatting commands", () => {
  const inlineCases: Array<{
    query: string;
    mark: "bold" | "italic" | "strike" | "code";
  }> = [
    { query: "bold", mark: "bold" },
    { query: "italic", mark: "italic" },
    { query: "strike", mark: "strike" },
    { query: "mono", mark: "code" },
  ];

  for (const { query, mark } of inlineCases) {
    it(`/${query} toggles ${mark} and reports its current state`, () => {
      const editor = makeEditor();
      try {
        editor.commands.setContent(`<p>/${query}</p>`);
        editor.commands.focus("end");

        const matches = getMatchingSlashCommands(editor);
        const command = matches.find((item) => item.id === query);
        expect(command).toBeDefined();
        expect(getSlashCommandName(editor, command!)).toBe(`/${query}`);

        command!.run(editor);

        expect(editor.state.doc.textContent).toBe("");
        expect(editor.isActive(mark)).toBe(true);
        expect(getSlashCommandName(editor, command!)).toBe(`/${query} off`);

        command!.run(editor);

        expect(editor.isActive(mark)).toBe(false);
        expect(getSlashCommandName(editor, command!)).toBe(`/${query}`);
      } finally {
        editor.destroy();
      }
    });
  }

  it("/bold off preserves the paragraph and toggles the active mark", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>already <strong>bold/bold</strong></p>");
      editor.commands.focus("end");
      const slashPos = editor.state.selection.from - "/bold".length;
      setSlashMenuState(editor, slashPos);

      const matches = getMatchingSlashCommands(editor);
      const command = matches.find((item) => item.id === "bold");
      expect(command).toBeDefined();
      expect(getSlashCommandName(editor, command!)).toBe("/bold off");

      command!.run(editor);

      expect(editor.state.doc.textContent).toBe("already bold");
      expect(editor.isActive("bold")).toBe(false);
      expect(slashMenuStateKey.getState(editor.state)).toBeNull();
    } finally {
      editor.destroy();
    }
  });
});

describe("SlashCommandMenu — horizontal bar", () => {
  for (const query of ["bar", "dash", "divider"]) {
    it(`/${query} matches the divider command`, () => {
      const editor = makeEditor();
      try {
        editor.commands.setContent(`<p>/${query}</p>`);
        editor.commands.focus("end");

        const matches = getMatchingSlashCommands(editor);
        expect(matches[0]?.id).toBe("divider");
      } finally {
        editor.destroy();
      }
    });
  }

  it("/divider replaces the slash line with a horizontal rule", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/divider</p>");
      editor.commands.focus("end");

      const command = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "divider",
      );
      expect(command).toBeDefined();

      command!.run(editor);

      expect(editor.state.doc.textContent).toBe("");
      const hasHorizontalRule = editor.state.doc.content.content.some(
        (node) => node.type.name === "horizontalRule",
      );
      expect(hasHorizontalRule).toBe(true);
    } finally {
      editor.destroy();
    }
  });
});

/**
 * Simulates a single character of text input the way ProseMirror does:
 * invoke the SlashMenuStateExtension plugin's `handleTextInput`, then
 * insert the character into the document. Returning the plugin handler's
 * value lets callers assert on who claimed the input.
 */
const typeText = (editor: Editor, text: string): boolean => {
  const { from, to } = editor.state.selection;
  const plugin = editor.state.plugins.find(
    (p) => p.spec.key === slashMenuStateKey,
  );
  const handler = plugin?.props.handleTextInput;
  if (typeof handler !== "function") {
    throw new Error("SlashMenuStateExtension handleTextInput not found");
  }
  const plainHandler = handler as (
    view: typeof editor.view,
    from: number,
    to: number,
    text: string,
    deflt: () => unknown,
  ) => boolean | void;
  const handled = Boolean(
    plainHandler(editor.view, from, to, text, () =>
      editor.state.tr.insertText(text, from, to),
    ),
  );
  editor.commands.insertContent(text);
  return handled;
};

/**
 * Simulates a keydown the way ProseMirror does for the
 * SlashMenuStateExtension plugin: invoke its `handleKeyDown` prop
 * directly (locating it by plugin key rather than `view.someProp`,
 * which would surface whichever keymap registered first).
 */
const dispatchSlashKeyDown = (editor: Editor, key: string): void => {
  const plugin = editor.state.plugins.find(
    (p) => p.spec.key === slashMenuStateKey,
  );
  const handler = plugin?.props.handleKeyDown;
  if (typeof handler !== "function") {
    throw new Error("SlashMenuStateExtension handleKeyDown not found");
  }
  const plainHandler = handler as (
    view: typeof editor.view,
    event: KeyboardEvent,
  ) => boolean | void;
  plainHandler(editor.view, new KeyboardEvent("keydown", { key }));
};

describe("SlashCommandMenu — slash state tracking", () => {
  it("marks the slash position when the user types `/`", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>hello</p>");
      editor.commands.focus("end");

      // Simulate typing "/" at the caret by invoking the plugin's
      // handleTextInput directly. We identify our plugin by its
      // exported key — `view.someProp` iterates by priority and
      // doesn't surface "the plugin with this specific key".
      const plugin = editor.state.plugins.find(
        (p) => p.spec.key === slashMenuStateKey,
      );
      if (!plugin) {
        throw new Error("SlashMenuStateExtension plugin not registered");
      }
      const handler = plugin.props.handleTextInput;
      if (typeof handler !== "function") {
        throw new Error(
          "SlashMenuStateExtension plugin has no handleTextInput",
        );
      }
      // Cast to a no-`this` function type so we don't have to
      // provide a `this` binding.
      const plainHandler = handler as (
        view: typeof editor.view,
        from: number,
        to: number,
        text: string,
        deflt: () => unknown,
      ) => boolean | void;
      plainHandler(editor.view, 6, 6, "/", () =>
        editor.state.tr.insertText("/", 6, 6),
      );

      // Insert the "/" for real so the doc text matches reality.
      editor.commands.insertContent("/");

      const state = slashMenuStateKey.getState(editor.state);
      expect(state).toEqual({ pos: 6, dismissed: false });
    } finally {
      editor.destroy();
    }
  });

  it("opens the menu when the slash state is set mid-paragraph", () => {
    const editor = makeEditor();
    try {
      // "hello/" with caret at position 7 (after the slash). Setting
      // the slash state directly is the test-friendly equivalent of
      // the user having typed the slash.
      editor.commands.setContent("<p>hello/</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 6);

      expect(isSlashCommandContext(editor)).toBe(true);

      // The query is whatever lives between the slash and the caret —
      // empty here, so all built-ins match with score 0.
      const matches = getMatchingSlashCommands(editor);
      expect(matches.length).toBeGreaterThan(0);
    } finally {
      editor.destroy();
    }
  });

  it("opens the menu inside a list, code block, and table cell", () => {
    const editor = makeEditor();
    try {
      const cases: Array<{
        setup: (candidate: Editor) => void;
        label: string;
      }> = [
        {
          label: "bullet list",
          setup: (candidate) => {
            candidate.commands.toggleBulletList();
            candidate.commands.focus("end");
          },
        },
        {
          label: "code block",
          setup: (candidate) => {
            candidate.commands.setCodeBlock();
            candidate.commands.focus("end");
          },
        },
        {
          label: "table cell",
          setup: (candidate) => {
            candidate.commands.insertTable({
              rows: 2,
              cols: 2,
              withHeaderRow: false,
            });
            candidate.commands.focus("start");
          },
        },
      ];

      for (const { setup, label } of cases) {
        const candidate = makeEditor();
        try {
          setup(candidate);
          candidate.commands.insertContent("/bold");
          const slashPos = candidate.state.selection.from - "/bold".length;
          setSlashMenuState(candidate, slashPos);

          expect(isSlashCommandContext(candidate), label).toBe(true);
          expect(
            getMatchingSlashCommands(candidate).some(
              (command) => command.id === "bold",
            ),
            label,
          ).toBe(true);
        } finally {
          candidate.destroy();
        }
      }
    } finally {
      editor.destroy();
    }
  });

  it("opens the menu with a text selection after the slash query", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/bold selected</p>");
      editor.commands.focus("end");
      editor.commands.setTextSelection({ from: 6, to: 14 });
      setSlashMenuState(editor, 1);

      expect(isSlashCommandContext(editor)).toBe(true);
      expect(
        getMatchingSlashCommands(editor).some(
          (command) => command.id === "bold",
        ),
      ).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  it("does NOT open the menu when the slash state is set in a different paragraph", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>first/</p><p>second</p>");
      // Caret lives in the second paragraph.
      editor.commands.focus("end");
      // Pretend the user typed "/" inside the first paragraph.
      setSlashMenuState(editor, 6);

      expect(isSlashCommandContext(editor)).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("does NOT open the menu when the caret has moved back before the slash", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>hello/</p>");
      // Caret at position 5 (the "o" before the slash).
      editor.commands.setTextSelection(5);
      // Slash state says "/" was at position 6 — but the caret is now
      // behind it, so the menu should not open.
      setSlashMenuState(editor, 6);

      expect(isSlashCommandContext(editor)).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("closes the menu when ESC fires via the plugin", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>hello/</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 6);

      expect(isSlashCommandContext(editor)).toBe(true);

      // The plugin registered by SlashMenuStateExtension is the one
      // we want to invoke — `view.someProp("handleKeyDown", ...)`
      // would return whichever plugin registered first (typically
      // starter-kit's keymap), not ours. Find it by its key.
      dispatchSlashKeyDown(editor, "Escape");

      expect(slashMenuStateKey.getState(editor.state)?.dismissed).toBe(true);
      expect(isSlashCommandContext(editor)).toBe(false);

      // The "/" character itself stays in the doc — ESC only closes
      // the menu, it doesn't undo the slash.
      expect(editor.state.doc.textContent).toBe("hello/");
    } finally {
      editor.destroy();
    }
  });

  // Regression: `@tiptap/react`'s FloatingMenu only re-evaluates
  // `shouldShow` on transactions that change the document or selection,
  // so the meta-only dismissal used to leave the menu on screen. The
  // dismissal transaction must also carry the FloatingMenu's "hide"
  // meta. This test fails (and the menu stays visible) if that meta is
  // dropped.
  it("asks the floating menu to hide on ESC", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>hello/</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 6);

      const hideMetas: unknown[] = [];
      const onTransaction = ({
        transaction,
      }: {
        transaction: import("@tiptap/pm/state").Transaction;
      }) => {
        hideMetas.push(transaction.getMeta(slashMenuFloatingKey));
      };
      editor.on("transaction", onTransaction);
      try {
        dispatchSlashKeyDown(editor, "Escape");
      } finally {
        editor.off("transaction", onTransaction);
      }

      expect(hideMetas).toContain("hide");
    } finally {
      editor.destroy();
    }
  });

  it("hides the menu after typing a space (but keeps the slash text)", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p></p>");
      editor.commands.focus("end");
      typeText(editor, "/");
      typeText(editor, "b");
      expect(isSlashCommandContext(editor)).toBe(true);

      typeText(editor, " ");

      expect(slashMenuStateKey.getState(editor.state)?.dismissed).toBe(true);
      expect(isSlashCommandContext(editor)).toBe(false);
      // The typed text is preserved, only the menu is hidden.
      expect(editor.state.doc.textContent).toBe("/b ");
    } finally {
      editor.destroy();
    }
  });

  it("does not trigger on a bare `-` after the slash", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p></p>");
      editor.commands.focus("end");
      typeText(editor, "/");
      expect(isSlashCommandContext(editor)).toBe(true);

      typeText(editor, "-");

      expect(slashMenuStateKey.getState(editor.state)?.dismissed).toBe(true);
      expect(isSlashCommandContext(editor)).toBe(false);
      expect(editor.state.doc.textContent).toBe("/-");
    } finally {
      editor.destroy();
    }
  });

  it("still allows a hyphen inside a longer query (e.g. `/heading-1`)", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p></p>");
      editor.commands.focus("end");
      typeText(editor, "/");
      for (const char of "heading") typeText(editor, char);
      typeText(editor, "-");

      expect(isSlashCommandContext(editor)).toBe(true);
      expect(
        getMatchingSlashCommands(editor).some(
          (command) => command.id === "heading-1",
        ),
      ).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  it("re-arms the menu when a new `/` is typed after dismissal", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p></p>");
      editor.commands.focus("end");
      typeText(editor, "/");
      typeText(editor, "-");
      expect(isSlashCommandContext(editor)).toBe(false);

      // A fresh slash anywhere (e.g. on the next line) re-opens the menu.
      editor.commands.splitBlock();
      typeText(editor, "/");

      expect(slashMenuStateKey.getState(editor.state)?.dismissed).toBe(false);
      expect(isSlashCommandContext(editor)).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  // Regression: a code block whose content happens to *start* with a
  // slash (a `//` comment, a path, or any later JSX closing tag like
  // `</Modal>`) used to open the slash menu from any caret position,
  // because the fallback only checked the first character of the block.
  it("does NOT open the menu for code that only starts with a slash", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent(
        "<pre><code>// ❌ Config props\n" +
          '<Modal type="confirmation" />\n' +
          "// ✅ Compose from parts\n" +
          "<Modal>\n" +
          "  <Modal.Header />\n" +
          "  <Modal.Body>Are you sure?</Modal.Body>\n" +
          "  <Modal.Footer>\n" +
          "    <Button>Cancel</Button>\n" +
          "  </Modal.Footer>\n" +
          "</Modal></code></pre>",
      );
      // Caret at the very end, right after the final `</Modal>`.
      editor.commands.focus("end");

      expect(isSlashCommandContext(editor)).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("does NOT open the menu for an inline slash surrounded by text", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>const a = b / c</p>");
      editor.commands.focus("end");

      expect(isSlashCommandContext(editor)).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("still opens the menu for pasted content that is a slash command", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/bold</p>");
      editor.commands.focus("end");

      expect(isSlashCommandContext(editor)).toBe(true);
      expect(getMatchingSlashCommands(editor)[0]?.id).toBe("bold");
    } finally {
      editor.destroy();
    }
  });

  it("clearSlashLine clears the slash menu state as well", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/bold</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      clearSlashLine(editor);

      expect(slashMenuStateKey.getState(editor.state)).toBeNull();
    } finally {
      editor.destroy();
    }
  });
});

// Regression: the arrow-key listener is installed for the editor's whole
// lifetime (it is not conditional on the menu being open), so it must not
// claim ArrowUp/ArrowDown outside a slash context. Before the guard, every
// vertical keypress was `preventDefault`-ed, which broke caret movement
// everywhere in the document, including inside code blocks.
describe("SlashCommandMenu - arrow key ownership", () => {
  it("does not claim arrow keys for plain prose", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>just some text</p>");
      editor.commands.focus("end");

      expect(shouldHandleSlashMenuArrowKey(editor, true)).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("does not claim arrow keys for code blocks", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent(
        "<pre><code>const a = 1;\nconst b = 2;</code></pre>",
      );
      editor.commands.focus("end");

      expect(shouldHandleSlashMenuArrowKey(editor, true)).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("does not claim arrow keys when the menu is disabled", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      expect(shouldHandleSlashMenuArrowKey(editor, false)).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("claims arrow keys while the menu is open", () => {
    const editor = makeEditor();
    try {
      editor.commands.setContent("<p>/</p>");
      editor.commands.focus("end");
      setSlashMenuState(editor, 1);

      expect(shouldHandleSlashMenuArrowKey(editor, true)).toBe(true);
    } finally {
      editor.destroy();
    }
  });
});

// `/mermaid` creates a *normal* code block tagged `language: "mermaid"`:
// there is no dedicated node type, so the diagram round-trips through
// markdown as a plain fenced code block.
describe("SlashCommandMenu — mermaid command", () => {
  /** Snapshot of every code block plus its parent, so nesting is visible. */
  const collectCodeBlocks = (
    editor: Editor,
  ): Array<{
    language: string | null | undefined;
    text: string;
    parentType: string;
  }> => {
    const blocks: Array<{
      language: string | null | undefined;
      text: string;
      parentType: string;
    }> = [];
    editor.state.doc.descendants((node, _pos, parent) => {
      if (node.type.name === "codeBlock") {
        blocks.push({
          language: node.attrs.language as string | null | undefined,
          text: node.textContent,
          parentType: parent?.type.name ?? "doc",
        });
      }
    });
    return blocks;
  };

  it("matches the `/mermaid` and `/diagram` queries exactly once", () => {
    const editor = makeCodeBlockEditor();
    try {
      for (const query of ["mermaid", "diagram"]) {
        editor.commands.setContent(`<p>/${query}</p>`);
        editor.commands.focus("end");

        const mermaidMatches = getMatchingSlashCommands(editor).filter(
          (command) => command.id === "mermaid",
        );
        expect(mermaidMatches, query).toHaveLength(1);
        expect(mermaidMatches[0]?.label).toBe("Mermaid diagram");
      }
    } finally {
      editor.destroy();
    }
  });

  it("exposes an optional diagram type argument", () => {
    const editor = makeCodeBlockEditor();
    try {
      const command = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "mermaid",
      );
      expect(command).toBeDefined();
      expect(getSlashCommandName(editor, command!)).toBe("/mermaid [type]");
      expect(createSlashCommandArguments(command!, {})).toMatchObject({
        raw: "flowchart",
        tokens: ["flowchart"],
        values: { type: "flowchart" },
      });
    } finally {
      editor.destroy();
    }
  });

  it("inserts the example for the requested diagram type", () => {
    const editor = makeCodeBlockEditor();
    try {
      editor.commands.setContent("<p>/mermaid</p>");
      editor.commands.focus("end");

      const command = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "mermaid",
      );
      expect(command).toBeDefined();
      command!.run(
        editor,
        createSlashCommandArguments(command!, { type: "sequence" }),
      );

      const blocks = collectCodeBlocks(editor);
      expect(blocks).toHaveLength(1);
      expect(blocks[0]?.language).toBe("mermaid");
      expect(blocks[0]?.text).toContain("sequenceDiagram");
      expect(editor.state.doc.textContent).not.toContain("/mermaid");
    } finally {
      editor.destroy();
    }
  });

  it("accepts diagram aliases and falls back to flowchart for unknown types", () => {
    const editor = makeCodeBlockEditor();
    try {
      editor.commands.setContent("<p>/mermaid</p>");
      editor.commands.focus("end");

      const command = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "mermaid",
      );
      expect(command).toBeDefined();

      command!.run(
        editor,
        createSlashCommandArguments(command!, { type: "classDiagram" }),
      );
      expect(collectCodeBlocks(editor)[0]?.text).toContain("classDiagram");

      editor.commands.setContent("<p>/mermaid</p>");
      editor.commands.focus("end");
      command!.run(
        editor,
        createSlashCommandArguments(command!, { type: "not-a-type" }),
      );
      expect(collectCodeBlocks(editor)[0]?.text).toContain("flowchart TD");
    } finally {
      editor.destroy();
    }
  });

  it("replaces `/mermaid` with a template-filled mermaid code block", () => {
    const editor = makeCodeBlockEditor();
    try {
      editor.commands.setContent("<p>/mermaid</p>");
      editor.commands.focus("end");

      const command = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "mermaid",
      );
      expect(command).toBeDefined();
      command!.run(editor);

      const blocks = collectCodeBlocks(editor);
      expect(blocks).toHaveLength(1);
      expect(blocks[0]?.language).toBe("mermaid");
      expect(blocks[0]?.parentType).toBe("doc");
      // The starter diagram is pre-filled so the preview renders at once.
      expect(blocks[0]?.text).toContain("flowchart TD");
      // The typed slash query must not leak into the document.
      expect(editor.state.doc.textContent).not.toContain("/mermaid");
    } finally {
      editor.destroy();
    }
  });

  it("inserts a sibling block instead of nesting when the caret is inside a code block", () => {
    const editor = makeCodeBlockEditor();
    try {
      editor.commands.setContent("<pre><code>/mermaid</code></pre>");
      // Put the caret after the query, inside the code block (the code
      // block spans 0..10 and its text starts at 1). `focus("end")` would
      // land after the block instead.
      editor.commands.setTextSelection(9);
      // The "/" lives at document position 1 (inside the code block).
      setSlashMenuState(editor, 1);

      const command = getMatchingSlashCommands(editor).find(
        (candidate) => candidate.id === "mermaid",
      );
      expect(command).toBeDefined();
      command!.run(editor);

      const blocks = collectCodeBlocks(editor);
      // The pre-existing block survives as an empty sibling; the diagram
      // is a second top-level block. No code block may contain another.
      expect(blocks.every((block) => block.parentType === "doc")).toBe(true);
      const mermaidBlocks = blocks.filter(
        (block) => block.language === "mermaid",
      );
      expect(mermaidBlocks).toHaveLength(1);
      expect(mermaidBlocks[0]?.text).toContain("flowchart TD");
      expect(editor.state.doc.textContent).not.toContain("/mermaid");
    } finally {
      editor.destroy();
    }
  });
});
