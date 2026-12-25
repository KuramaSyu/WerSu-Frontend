import type { SlashCommand } from "../slashCommandTypes";

/**
 * Scores how well a command matches the typed slash query.
 * Scores go from -1 (no match) to 100 (perfect match).
 */
export class SlashCommandScorer {
  constructor(private readonly query: string) {}

  score(command: SlashCommand): number {
    const query = this.query;
    // Higher score means "better" match for Enter-to-select behavior.
    if (!query) {
      return 0;
    }

    if (command.id === query) {
      return 100;
    }

    if (command.id.startsWith(query)) {
      return 80;
    }

    if (command.label.toLowerCase().startsWith(query)) {
      return 70;
    }

    if (command.keywords.some((keyword) => keyword === query)) {
      return 60;
    }

    if (command.keywords.some((keyword) => keyword.startsWith(query))) {
      return 50;
    }

    if (command.label.toLowerCase().includes(query)) {
      return 40;
    }

    if (command.id.includes(query)) {
      return 30;
    }

    if (command.keywords.some((keyword) => keyword.includes(query))) {
      return 20;
    }

    return -1;
  }
}
