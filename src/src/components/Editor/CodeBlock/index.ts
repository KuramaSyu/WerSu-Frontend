// Public API for the code-block subsystem: extension, themer, node view
// and keyboard/list commands. Existing importers use
// `components/Editor/CodeBlock` (folder index).

export { CustomCodeBlock, default } from "./CustomCodeBlock";
export { CodeBlockThemer } from "./CodeBlockThemer";
export { CodeBlockNodeView } from "./nodeView/CodeBlockNodeView";

export {
  CodeBlockTabKeyHandler,
  handleCodeBlockTabKey,
} from "./commands/codeBlockTabKey";

export {
  canExitCodeBlockToList,
  exitCodeBlockToList,
  findCodeBlockListExitContext,
  type CodeBlockListExitContext,
} from "./commands/codeBlockListExit";

export {
  canIndentCodeBlockIntoList,
  findCodeBlockListContext,
  indentCodeBlockIntoList,
  type CodeBlockListContext,
} from "./commands/codeBlockListIndent";

export {
  canOutdentCodeBlockFromList,
  findCodeBlockOutdentContext,
  outdentCodeBlockFromList,
  type CodeBlockOutdentContext,
} from "./commands/codeBlockListOutdent";
