// @vitest-environment node
/// <reference types="node" />
import { readFileSync, readdirSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Guideline: every CSS transition must be built with
 * `theme.transitions.create(...)` so durations/easings follow the theme.
 *
 * The scan covers all `.ts`/`.tsx` sources plus plain CSS files. CSS is
 * the only allowed exception: stylesheets have no access to the MUI
 * theme object, so their transitions are listed explicitly below. Keep
 * this list small — add a new entry only if a stylesheet genuinely
 * cannot use the theme helper.
 */
const PACKAGE_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const SOURCE_ROOT = join(PACKAGE_ROOT, "src");

interface TransitionException {
  file: string;
  /** Normalised CSS transition value, or `all` to allow the whole file. */
  value: string;
  reason: string;
}

const EXCEPTIONS: readonly TransitionException[] = [
  {
    file: "src/index.css",
    value: "border-color 0.25s",
    reason: "Global stylesheet; no MUI theme available.",
  },
  {
    file: "src/styles/tiptap.css",
    value: "opacity 180ms ease, background-color 180ms ease, color 180ms ease",
    reason: "ProseMirror stylesheet; no MUI theme available.",
  },
  {
    file: "src/styles/tiptap.css",
    value:
      "background-color 170ms ease, border-color 170ms ease, box-shadow 170ms ease",
    reason: "ProseMirror stylesheet; no MUI theme available.",
  },
  {
    file: "src/styles/tiptap.css",
    value:
      "transform 320ms cubic-bezier(0.22, 2.1, 0.5, 1.15), opacity 90ms ease-out",
    reason: "ProseMirror stylesheet; no MUI theme available.",
  },
  {
    file: "src/styles/tiptap.css",
    value:
      "transform 140ms cubic-bezier(0.34, 1.25, 0.64, 1), height 140ms cubic-bezier(0.34, 1.25, 0.64, 1)",
    reason: "ProseMirror stylesheet; no MUI theme available.",
  },
  {
    file: "src/styles/tiptap.css",
    value:
      "transform 140ms cubic-bezier(0.34, 1.3, 0.64, 1), width 140ms cubic-bezier(0.34, 1.1, 0.64, 1), height 140ms cubic-bezier(0.34, 1.3, 0.64, 1)",
    reason: "ProseMirror stylesheet; no MUI theme available.",
  },
];

function collectFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) return collectFiles(fullPath);
    if (!entry.isFile()) return [];
    const extension = extname(entry.name);
    if (extension !== ".ts" && extension !== ".tsx" && extension !== ".css") {
      return [];
    }
    // Test files contain fixtures and scan patterns by design.
    if (/\.[jt]sx?$/.test(entry.name) && /\.test\.[jt]sx?$/.test(entry.name)) {
      return [];
    }
    return [fullPath];
  });
}

function fileKey(path: string): string {
  return relative(PACKAGE_ROOT, path).split("\\").join("/");
}

function normaliseCssValue(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function isException(file: string, value: string): boolean {
  return EXCEPTIONS.some(
    (exception) =>
      exception.file === file &&
      (exception.value === "all" || exception.value === value),
  );
}

interface Finding {
  file: string;
  line: number;
  value: string;
  source: "ts" | "css";
}

function hasThemeCreate(node: ts.Node): boolean {
  return node.getText().includes(".transitions.create(");
}

/** True when the expression embeds a literal CSS transition value. */
function containsManualString(node: ts.Node): boolean {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text.trim() !== "none";
  }
  if (ts.isTemplateExpression(node)) return true;

  let found = false;
  node.forEachChild((child) => {
    if (!found && containsManualString(child)) found = true;
  });
  return found;
}

function isTransitionProperty(name: ts.PropertyName | ts.BindingName): boolean {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) {
    return name.text === "transition";
  }
  return false;
}

function scanTypeScript(path: string, source: string): Finding[] {
  const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
  const findings: Finding[] = [];

  const report = (node: ts.Node, initializer: ts.Expression) => {
    const value = initializer.getText(sourceFile).replace(/\s+/g, " ");
    const { line } = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile),
    );
    findings.push({
      file: fileKey(path),
      line: line + 1,
      value,
      source: "ts",
    });
  };

  const check = (node: ts.Node, initializer: ts.Expression | undefined) => {
    if (!initializer) return;
    if (hasThemeCreate(initializer)) return;
    if (!containsManualString(initializer)) return;
    report(node, initializer);
  };

  const visit = (node: ts.Node) => {
    // `transition: "..."`, `transition: theme => ...`, ...
    if (ts.isPropertyAssignment(node) && isTransitionProperty(node.name)) {
      check(node, node.initializer);
    }

    // `const transition = "..."` / `const MOVE_TRANSITION = \`...\``
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      if (/transition/i.test(node.name.text)) {
        check(node, node.initializer);
      }
    }

    // `element.style.transition = "..."`
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      node.left.name.text === "transition"
    ) {
      check(node, node.right);
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return findings;
}

function scanCss(path: string, source: string): Finding[] {
  const findings: Finding[] = [];
  const declaration = /transition\s*:\s*([^;}]+)/g;
  const file = fileKey(path);

  for (const match of source.matchAll(declaration)) {
    const value = normaliseCssValue(match[1] ?? "");
    if (!value || value === "none") continue;
    if (isException(file, value)) continue;
    const line = source.slice(0, match.index).split("\n").length;
    findings.push({ file, line, value, source: "css" });
  }

  return findings;
}

describe("transition guideline", () => {
  it("builds every transition with theme.transitions.create", () => {
    const findings = collectFiles(SOURCE_ROOT).flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return path.endsWith(".css")
        ? scanCss(path, source)
        : scanTypeScript(path, source);
    });

    const report = findings
      .map(
        (finding) =>
          `${finding.file}:${finding.line} uses a manual transition (${finding.source}): ${finding.value}`,
      )
      .sort()
      .join("\n");

    expect(
      findings,
      `Manual transitions found. Use theme.transitions.create(...) instead, or add a documented entry to EXCEPTIONS in this test.\n${report}`,
    ).toEqual([]);
  });

  it("keeps the exception list valid", () => {
    for (const exception of EXCEPTIONS) {
      expect(() => readFileSync(resolve(PACKAGE_ROOT, exception.file))).not.toThrow();
    }
  });
});
