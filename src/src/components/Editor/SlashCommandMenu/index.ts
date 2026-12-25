// Public API for the slash-command system. Existing importers use
// `./SlashCommandMenu` (now resolved to this folder's index) and keep
// working unchanged.

// Re-export the public slash-command API so existing importers keep
// working while the types live in a dependency-free module (the composer
// imports them too, which would otherwise be a cycle).
export type {
  SlashCommand,
  SlashCommandArgument,
  SlashCommandArgumentAutocomplete,
  SlashCommandArgumentOption,
  SlashCommandArguments,
  SlashCommandAutocompleteContext,
} from "../slashCommandTypes";
export {
  EMPTY_SLASH_COMMAND_ARGUMENTS,
  createSlashCommandArguments,
} from "../slashCommandTypes";

export type { SlashCommandComposerState } from "./slashCommandComposerExtension";
export {
  SlashCommandComposerExtension,
  clearSlashCommandComposer,
  openSlashCommandComposer,
  slashCommandComposerKey,
} from "./slashCommandComposerExtension";

export {
  SlashMenuStateExtension,
  setSlashMenuState,
  slashMenuFloatingKey,
  slashMenuStateKey,
} from "./slashMenuState";

export {
  clearSlashCommand,
  clearSlashLine,
} from "./slashCommandDocument";

export {
  SlashCommandRegistry,
  getMatchingSlashCommands,
  getSlashCommandName,
} from "./slashCommandRegistry";

export {
  activateSlashCommand,
  isSlashCommandContext,
  runBestSlashCommand,
  shouldHandleSlashMenuArrowKey,
} from "./slashCommandActions";

export { SlashCommandMenu } from "./components/SlashCommandMenu";
export type { SlashCommandMenuProps } from "./types";
