import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { Stack, Typography } from "@mui/material";
import type {
  SlashCommandArgument,
  SlashCommandArgumentOption,
} from "../slashCommandTypes";
import { ArgumentChip } from "../ArgumentChip";
import type { SlashCommandComposerController } from "./SlashCommandComposerController";
import { SuggestionMenu } from "./SuggestionMenu";
import { useArgumentSuggestions } from "./useArgumentSuggestions";


const MAX_SUGGESTIONS = 50;

interface SlashCommandComposerProps {
  controller: SlashCommandComposerController;
}


/**
 * Discord-style slash-command argument composer.
 *
 * Every declared argument is rendered as a bordered chip: argument name
 * on the left with a darker background, value input on the right. The
 * currently focused argument opens an autocomplete dropdown above the
 * composer. Enter runs the command once all required arguments have a
 * value; Escape (or Backspace in an empty first argument) closes the
 * composer without running it.
 */
export const SlashCommandComposer = ({
  controller,
}: SlashCommandComposerProps) => {
  const args = useMemo(
    () => controller.command.arguments ?? [],
    [controller.command],
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [removedArgs, setRemovedArgs] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [focusedName, setFocusedName] = useState<string | null>(
    args[0]?.name ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  // Async autocomplete results are kept while a new query loads, so the
  // list does not disappear/reappear (flicker) on every keystroke. Static
  // sources are filtered synchronously from render state instead.
  const [asyncSuggestions, setAsyncSuggestions] = useState<
    SlashCommandArgumentOption[]
  >([]);
  const [asyncSuggestionsLoading, setAsyncSuggestionsLoading] = useState(
    () => typeof args[0]?.autocomplete === "function",
  );
  // Name of the argument whose suggestion popup was dismissed with ESC.
  // Scoping by argument name means focusing another argument re-opens it
  // without a state-resetting effect.
  const [suggestionsDismissedFor, setSuggestionsDismissedFor] = useState<
    string | null
  >(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState(0);
  const [anchorEl, setAnchorEl] = useState<HTMLInputElement | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const includedArgs = useMemo(
    () => args.filter((argument) => !removedArgs.has(argument.name)),
    [args, removedArgs],
  );
  const focusedArg =
    includedArgs.find((argument) => argument.name === focusedName) ??
    includedArgs[0] ??
    null;
  const focusedIndex = focusedArg
    ? includedArgs.findIndex((argument) => argument.name === focusedArg.name)
    : -1;
  const query = focusedArg ? (values[focusedArg.name] ?? "") : "";
  const autocompleteSource = focusedArg?.autocomplete;
  const staticSuggestions = Array.isArray(autocompleteSource)
    ? autocompleteSource
    : null;
  const suggestions = useArgumentSuggestions({
    staticSuggestions,
    asyncSuggestions,
    query,
    focusedArg,
  });
  const suggestionsLoading = asyncSuggestionsLoading && !staticSuggestions;
  const suggestionsDismissed =
    Boolean(focusedArg) && suggestionsDismissedFor === focusedArg?.name;
  const autocompleteOpen =
    Boolean(autocompleteSource) && !suggestionsDismissed;

  // Focus (and therefore open) the active argument input. Defer by a
  // task: on first mount the composer is rendered into a widget container
  // that is inserted into the editor DOM after the React root starts, so
  // focusing synchronously would be a no-op on the detached element.
  useEffect(() => {
    const input = focusedArg
      ? inputRefs.current[focusedArg.name]
      : null;
    if (!input) return;
    const timer = window.setTimeout(() => input.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [focusedArg]);

  // Load async suggestions for the active argument. Static sources are
  // filtered synchronously above and never trigger a loading cycle.
  useEffect(() => {
    if (
      !focusedArg ||
      typeof autocompleteSource !== "function" ||
      suggestionsDismissed
    ) {
      return;
    }

    const source = autocompleteSource;
    const abortController = new AbortController();
    let cancelled = false;

    const load = async () => {
      if (cancelled) return;
      setAsyncSuggestionsLoading(true);
      try {
        const loaded = await source({
          editor: controller.editor,
          command: controller.command,
          argument: focusedArg,
          query,
          values,
          signal: abortController.signal,
        });
        if (!cancelled) {
          setAsyncSuggestions(
            Array.from(loaded).slice(0, MAX_SUGGESTIONS),
          );
        }
      } catch {
        if (!cancelled) {
          setAsyncSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setAsyncSuggestionsLoading(false);
        }
      }
    };

    // Debounced so server-side searches are not fired for every keystroke.
    const timer = window.setTimeout(load, 140);
    return () => {
      cancelled = true;
      abortController.abort();
      window.clearTimeout(timer);
    };
    // `values` is included so async sources see values of other arguments.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    focusedArg,
    autocompleteSource,
    query,
    suggestionsDismissed,
    controller.editor,
    controller.command,
  ]);

  const safeSuggestionIndex =
    suggestions.length === 0
      ? 0
      : Math.min(selectedSuggestion, suggestions.length - 1);
  const selectedItemRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    selectedItemRef.current?.scrollIntoView({ block: "nearest" });
  }, [safeSuggestionIndex]);

  const setValue = (name: string, value: string) => {
    setValues((previous) => ({ ...previous, [name]: value }));
    setError(null);
    setSuggestionsDismissedFor(null);
    setSelectedSuggestion(0);
  };

  const focusArgument = (argument: SlashCommandArgument | undefined) => {
    if (!argument || argument.name === focusedArg?.name) return;
    setAsyncSuggestions([]);
    setAsyncSuggestionsLoading(
      typeof argument.autocomplete === "function",
    );
    setSelectedSuggestion(0);
    setFocusedName(argument.name);
  };

  const chooseSuggestion = (option: SlashCommandArgumentOption | undefined) => {
    if (!option || !focusedArg) return;
    setValues((previous) => ({
      ...previous,
      [focusedArg.name]: option.value,
    }));
    setError(null);
    // Mouse selection fills the field and moves forward if there is another
    // argument. It never wraps back to the first field.
    const next = includedArgs[focusedIndex + 1];
    if (next) {
      focusArgument(next);
    } else {
      setSuggestionsDismissedFor(focusedArg.name);
    }
  };

  const resolvedValue = (
    argument: SlashCommandArgument,
    source: Readonly<Record<string, string>> = values,
  ): string =>
    (source[argument.name]?.trim() || argument.defaultValue?.trim() || "").trim();

  const tryExecute = (source: Readonly<Record<string, string>> = values) => {
    const missing = includedArgs.find(
      (argument) => argument.required && !resolvedValue(argument, source),
    );
    if (missing) {
      setError(`Please enter a value for “${missing.name}”.`);
      focusArgument(missing);
      return;
    }
    controller.execute({ ...source }, Array.from(removedArgs));
  };

  const tabNextArgumentOrExecute = (source: Readonly<Record<string, string>>) => {
    const next = includedArgs[focusedIndex + 1];
    if (next) {
      focusArgument(next);
      return;
    }
    tryExecute(source);
  };

  const removeFocusedArg = () => {
    if (!focusedArg) {
      controller.cancel();
      return;
    }
    // Required arguments cannot be removed, but an empty first required
    // argument is the same as backing out of the command.
    if (focusedArg.required || includedArgs.length <= 1) {
      controller.cancel();
      return;
    }
    const previous = includedArgs[Math.max(0, focusedIndex - 1)];
    setValues((current) => {
      const next = { ...current };
      delete next[focusedArg.name];
      return next;
    });
    setRemovedArgs((current) => {
      const next = new Set(current);
      next.add(focusedArg.name);
      return next;
    });
    focusArgument(previous);
  };

  const handleKeyDown = (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => {
    // Keep ProseMirror's editor keymap out of the composer input.
    event.stopPropagation();

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!autocompleteOpen) return;
      event.preventDefault();
      if (suggestions.length === 0) return;
      setSelectedSuggestion((current) =>
        event.key === "ArrowDown"
          ? (current + 1) % suggestions.length
          : (current - 1 + suggestions.length) % suggestions.length,
      );
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      // Enter always finishes the command. Missing required arguments use
      // their defaults; the highlighted autocomplete row is not applied.
      tryExecute();
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      const suggestion =
        autocompleteOpen && focusedArg
          ? suggestions[safeSuggestionIndex]
          : undefined;

      if (suggestion && focusedArg) {
        const nextValues = {
          ...values,
          [focusedArg.name]: suggestion.value,
        };
        setValues(nextValues);
        setError(null);
        setSuggestionsDismissedFor(null);
        tabNextArgumentOrExecute(nextValues);
        return;
      }

      // No suggestion to apply: move to the next argument, or create the
      // block when this was the last one.
      tabNextArgumentOrExecute(values);
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      if (autocompleteOpen) {
        setSuggestionsDismissedFor(focusedArg?.name ?? null);
        return;
      }
      controller.cancel();
      return;
    }

    if (event.key === "Backspace") {
      const input = event.currentTarget;
      if (
        query.length === 0 &&
        input.selectionStart === 0 &&
        input.selectionEnd === 0
      ) {
        event.preventDefault();
        removeFocusedArg();
      }
    }
  };

  return (
    <Stack
      component="span"
      direction="row"
      spacing={1}
      useFlexGap
      data-slash-command-composer
      onMouseDown={(event) => event.stopPropagation()}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        ml: 1,
        verticalAlign: "middle",
      }}
    >
      {includedArgs.map((argument) => {
        const isFocused = argument.name === focusedArg?.name;
        return (
          <ArgumentChip
            key={argument.name}
            argument={argument}
            value={values[argument.name] ?? ""}
            focused={isFocused}
            inputRef={(input) => {
              inputRefs.current[argument.name] = input;
              if (isFocused && input) {
                setAnchorEl(input);
              }
            }}
            onChange={(value) => setValue(argument.name, value)}
            onKeyDown={handleKeyDown}
            onFocus={() => focusArgument(argument)}
            onLabelClick={() => focusArgument(argument)}
          />
        );
      })}

      {error ? (
        <Typography component="span" variant="caption" color="error">
          {error}
        </Typography>
      ) : null}

      {focusedArg?.description && !autocompleteSource ? (
        <Typography
          component="span"
          variant="caption"
          color="text.secondary"
        >
          {focusedArg.description}
        </Typography>
      ) : null}

      <SuggestionMenu
        anchorEl={anchorEl}
        open={autocompleteOpen}
        focusedArg={focusedArg}
        suggestions={suggestions}
        loading={suggestionsLoading}
        selectedIndex={safeSuggestionIndex}
        selectedItemRef={selectedItemRef}
        onChoose={chooseSuggestion}
        onHover={setSelectedSuggestion}
      />
    </Stack>
  );
};

export default SlashCommandComposer;
