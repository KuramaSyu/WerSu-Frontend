import { useMemo } from "react";
import type {
  SlashCommandArgument,
  SlashCommandArgumentOption,
} from "../slashCommandTypes";

const MAX_SUGGESTIONS = 50;

export interface UseArgumentSuggestionsParams {
  staticSuggestions: readonly SlashCommandArgumentOption[] | null;
  asyncSuggestions: SlashCommandArgumentOption[];
  query: string;
  focusedArg: SlashCommandArgument | null;
}

/**
 * Filters static options synchronously (or uses the already-loaded async
 * ones) and puts the argument's default first so Tab can autofill it.
 */
export const useArgumentSuggestions = ({
  staticSuggestions,
  asyncSuggestions,
  query,
  focusedArg,
}: UseArgumentSuggestionsParams): SlashCommandArgumentOption[] =>
  useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const sourceOptions = staticSuggestions
      ? normalizedQuery.length > 0
        ? staticSuggestions.filter((option) =>
            `${option.value} ${option.label ?? ""}`
              .toLowerCase()
              .includes(normalizedQuery),
          )
        : staticSuggestions
      : asyncSuggestions;
    const limited = sourceOptions.slice(0, MAX_SUGGESTIONS);

    // Put the argument's default first. Tab chooses the highlighted item,
    // so an empty argument then autofills its default without typing.
    const defaultValue = focusedArg?.defaultValue?.trim();
    if (!defaultValue) {
      return limited;
    }

    const defaultIndex = limited.findIndex(
      (option) => option.value === defaultValue,
    );
    if (defaultIndex > 0) {
      return [
        limited[defaultIndex],
        ...limited.slice(0, defaultIndex),
        ...limited.slice(defaultIndex + 1),
      ];
    }
    if (defaultIndex === 0 || normalizedQuery.length > 0) {
      return limited;
    }

    return [
      {
        value: defaultValue,
        label: defaultValue,
        description: "Default",
      },
      ...limited,
    ].slice(0, MAX_SUGGESTIONS);
  }, [staticSuggestions, query, asyncSuggestions, focusedArg?.defaultValue]);
