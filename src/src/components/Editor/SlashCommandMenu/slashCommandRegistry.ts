import type { Editor } from "@tiptap/core";
import type { SlashCommand } from "../slashCommandTypes";
import { builtInSlashCommands } from "./builtInSlashCommands";
import { SlashCommandDocument } from "./slashCommandDocument";
import { SlashCommandScorer } from "./slashCommandScorer";
import type { DisplayedSlashCommand } from "./types";

/** Returns the command name shown beneath a slash command label. */
export const getSlashCommandName = (
  editor: Editor,
  command: SlashCommand,
): string => {
  const name = command.getCommandName?.(editor) ?? `/${command.id}`;
  const argumentHint = (command.arguments ?? [])
    .map((argument) =>
      argument.required ? `<${argument.name}>` : `[${argument.name}]`,
    )
    .join(" ");
  return argumentHint ? `${name} ${argumentHint}` : name;
};

/**
 * Holds the static built-in slash commands plus the dynamically injected
 * ones, and resolves the commands matching the editor's current query.
 */
export class SlashCommandRegistry {
  private extraCommands: readonly SlashCommand[];

  constructor(
    private readonly builtInCommands: readonly SlashCommand[] = builtInSlashCommands,
    extraCommands: readonly SlashCommand[] = [],
  ) {
    this.extraCommands = extraCommands;
  }

  /** Replaces the dynamically injected commands (e.g. from a React prop). */
  setExtraCommands(commands: readonly SlashCommand[]): void {
    this.extraCommands = commands;
  }

  getExtraCommands(): readonly SlashCommand[] {
    return this.extraCommands;
  }

  /**
   * @returns slash commands matching the current query, sorted by score.
   * Built-ins come first so their declaration order wins ties with extras.
   */
  getMatchingCommands(editor: Editor): SlashCommand[] {
    const query = new SlashCommandDocument(editor).getQuery();
    const scorer = new SlashCommandScorer(query);

    return [...this.builtInCommands, ...this.extraCommands]
      .map((command, index) => ({
        command,
        score: scorer.score(command),
        index,
      }))
      .filter((item) => item.score >= 0)
      .sort((a, b) => {
        if (b.score !== a.score) {
          return b.score - a.score;
        }
        return a.index - b.index;
      })
      .map((item) => item.command);
  }

  getBestCommand(editor: Editor): SlashCommand | undefined {
    return this.getMatchingCommands(editor)[0];
  }

  getDisplayedCommands(editor: Editor): DisplayedSlashCommand[] {
    return this.getMatchingCommands(editor).map((command) => ({
      command,
      commandName: getSlashCommandName(editor, command),
    }));
  }
}

/**
 * @param editor
 * @param extraCommands optional dynamic commands injected by the parent
 * @returns slash commands that match the current query, sorted by score.
 */
export function getMatchingSlashCommands(
  editor: Editor,
  extraCommands: SlashCommand[] = [],
): SlashCommand[] {
  return new SlashCommandRegistry(builtInSlashCommands, extraCommands)
    .getMatchingCommands(editor);
}
