import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import type { TooltipProps } from "@mui/material";
import type { MostUsedAlgorithm } from "../../api/models/history";
import { FilterChip } from "../FilterChip";
import {
  DEFAULT_FREQUENTLY_USED_ALGORITHM,
  DEFAULT_FREQUENTLY_USED_COUNTING,
  DEFAULT_FREQUENTLY_USED_DAYS,
  DEFAULT_FREQUENTLY_USED_RAIL_LIMIT,
  DEFAULT_LAST_USED_DAYS,
  DEFAULT_LAST_USED_RAIL_LIMIT,
  FREQUENTLY_USED_ALGORITHM_LABEL,
  MAX_RAIL_LIMIT,
  MIN_RAIL_LIMIT,
  RAIL_WINDOW_OPTIONS,
  usePersonalizationSettings,
  type FrequentlyUsedCounting,
} from "../../zustand/usePersonalizationSettings";

/** Days that do not match a named preset are shown as a custom window. */
const findWindowOption = (days: number | null) =>
  RAIL_WINDOW_OPTIONS.find((option) => option.days === days);

const windowLabelForDays = (days: number | null): string | null => {
  if (days === null) {
    return null;
  }
  return findWindowOption(days)?.label ?? `${days} days`;
};

const COUNTING_LABELS: Record<FrequentlyUsedCounting, string> = {
  backend_default: "Use default",
  unique_per_day: "Count per day",
  every_call: "Count per use",
};

const COUNTING_TOOLTIPS: Record<FrequentlyUsedCounting, string> = {
  backend_default:
    "Use the backend default for how repeated opens of the same note are counted.",
  unique_per_day:
    "Count a note at most once per day, no matter how often you open it.",
  every_call:
    "Count every view, so a note you keep reopening climbs faster.",
};

const ALGORITHM_OPTIONS: {
  value: MostUsedAlgorithm;
  label: string;
  tooltip: string;
}[] = [
  {
    value: "MOST_USED_ALGORITHM_LOG_COUNT",
    label: "Log count",
    tooltip:
      "Each open adds a shrinking amount of score, so a few favourites cannot drown out everything else.",
  },
  {
    value: "MOST_USED_ALGORITHM_COUNT",
    label: "Count",
    tooltip:
      "Every open adds one point. Popular notes can run away with the list.",
  },
];

export interface NumberFilterDialogProps {
  open: boolean;
  title: string;
  description?: string;
  label: string;
  min: number;
  max: number;
  value: number;
  onCancel: () => void;
  onApply: (value: number) => void;
}

/**
 * Small modal used whenever a filter needs a numeric value. Keeping the
 * number input out of the chip row avoids inline text fields and matches
 * the rest of the app's modal-based filter editing.
 */
export const NumberFilterDialog: React.FC<NumberFilterDialogProps> = ({
  open,
  title,
  description,
  label,
  min,
  max,
  value,
  onCancel,
  onApply,
}) => {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (open) {
      setDraft(String(value));
    }
  }, [open, value]);

  const parsed = Number(draft);
  const valid =
    draft.trim() !== "" &&
    Number.isFinite(parsed) &&
    parsed >= min &&
    parsed <= max;

  const apply = () => {
    if (!valid) return;
    onApply(Math.round(parsed));
  };

  return (
    <Dialog open={open} onClose={onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          {description && (
            <Typography variant="body2" color="text.secondary">
              {description}
            </Typography>
          )}
          <TextField
            autoFocus
            type="number"
            size="small"
            label={label}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                apply();
              }
            }}
            helperText={`Enter a value between ${min} and ${max}.`}
            error={draft.trim() !== "" && !valid}
            slotProps={{ htmlInput: { min, max } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button onClick={apply} disabled={!valid} variant="contained">
          Apply
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/** One selectable option inside the expanded filter options area. */
const OptionChip: React.FC<{
  label: string;
  selected: boolean;
  tooltip?: string;
  tooltipPlacement?: TooltipProps["placement"];
  tooltipArrow?: boolean;
  onClick: () => void;
}> = ({
  label,
  selected,
  tooltip,
  tooltipPlacement = "top",
  tooltipArrow = false,
  onClick,
}) => {
  const chip = (
    <Chip
      label={label}
      clickable
      size="small"
      color={selected ? "primary" : "default"}
      variant={selected ? "filled" : "outlined"}
      onClick={onClick}
    />
  );
  return tooltip ? (
    <Tooltip title={tooltip} placement={tooltipPlacement} arrow={tooltipArrow}>
      {chip}
    </Tooltip>
  ) : (
    chip
  );
};

type LastUsedCategory = "window" | "entries";
type FrequentlyUsedCategory = "window" | "algorithm" | "counting" | "entries";

export interface LastUsedFilterValue {
  days: number;
  limit: number;
}

export interface LastUsedFilterChipsProps {
  value: LastUsedFilterValue;
  onChange: (next: LastUsedFilterValue) => void;
  /** Optional category expanded inline on first render. */
  initialCategory?: string | null;
  /** Large-panel presentation: tooltips above chips, option tooltips below. */
  panel?: boolean;
}

/**
 * Controlled chip-based filter row for the "Last used" section.
 *
 * Used both by the quick-filter modal (wired to persisted settings) and
 * by the large drawer (wired to local state so it never overwrites the
 * user's rail settings).
 */
export const LastUsedFilterChips: React.FC<LastUsedFilterChipsProps> = ({
  value,
  onChange,
  initialCategory = null,
  panel = false,
}) => {
  const { days, limit } = value;
  const [active, setActive] = useState<LastUsedCategory | null>(
    (initialCategory as LastUsedCategory | null) ?? null,
  );
  const [customOpen, setCustomOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);

  const windowOptions = RAIL_WINDOW_OPTIONS.filter(
    (option) => option.days !== null,
  );
  const isPresetWindow = findWindowOption(days) !== undefined;
  const isDefaultWindow = days === DEFAULT_LAST_USED_DAYS;
  const windowLabel = isDefaultWindow ? null : windowLabelForDays(days);

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
        <FilterChip
          label="Time window"
          value={windowLabel}
          tooltip={`Time window — only count activity within this period. Current: ${
            windowLabelForDays(days) ?? `${DEFAULT_LAST_USED_DAYS} days`
          }.`}
          tooltipPlacement={panel ? "top" : undefined}
          tooltipArrow={panel}
          selected={active === "window"}
          onClick={() =>
            setActive((current) => (current === "window" ? null : "window"))
          }
          onClear={() => onChange({ ...value, days: DEFAULT_LAST_USED_DAYS })}
        />
        <FilterChip
          label="Entries"
          value={limit !== DEFAULT_LAST_USED_RAIL_LIMIT ? `${limit} notes` : null}
          tooltip={`Number of notes shown in this section. Current: ${limit}. Click to change.`}
          tooltipPlacement={panel ? "top" : undefined}
          tooltipArrow={panel}
          onClick={() => setLimitOpen(true)}
          onClear={() =>
            onChange({ ...value, limit: DEFAULT_LAST_USED_RAIL_LIMIT })
          }
        />
      </Stack>

      {active === "window" && (
        <Stack
          direction="row"
          spacing={1}
          sx={{ mt: 1, flexWrap: "wrap", rowGap: 1 }}
        >
          {windowOptions.map((option) => (
            <OptionChip
              key={option.key}
              label={option.label}
              tooltip={`Only count activity within ${option.label.toLowerCase()}.`}
              tooltipPlacement={panel ? "bottom" : undefined}
              tooltipArrow={panel}
              selected={days === option.days}
              onClick={() => {
                onChange({
                  ...value,
                  days: option.days ?? DEFAULT_LAST_USED_DAYS,
                });
                setActive(null);
              }}
            />
          ))}
          <OptionChip
            label={isPresetWindow ? "Custom" : `Custom (${days} days)`}
            tooltip="Enter a custom number of days in a dialog."
            tooltipPlacement={panel ? "bottom" : undefined}
            tooltipArrow={panel}
            selected={!isPresetWindow}
            onClick={() => setCustomOpen(true)}
          />
        </Stack>
      )}

      <NumberFilterDialog
        open={customOpen}
        title="Custom time window"
        description="Only count activity within this many days."
        label="Days"
        min={1}
        max={3650}
        value={days}
        onCancel={() => setCustomOpen(false)}
        onApply={(next) => {
          onChange({ ...value, days: next });
          setCustomOpen(false);
          setActive(null);
        }}
      />

      <NumberFilterDialog
        open={limitOpen}
        title="Entries shown"
        description="How many last-used notes this section shows."
        label="Entries"
        min={MIN_RAIL_LIMIT}
        max={MAX_RAIL_LIMIT}
        value={limit}
        onCancel={() => setLimitOpen(false)}
        onApply={(next) => {
          onChange({ ...value, limit: next });
          setLimitOpen(false);
        }}
      />
    </Box>
  );
};

export interface FrequentlyUsedFilterValue {
  days: number | null;
  algorithm: MostUsedAlgorithm;
  counting: FrequentlyUsedCounting;
  limit: number;
}

export interface FrequentlyUsedFilterChipsProps {
  value: FrequentlyUsedFilterValue;
  onChange: (next: FrequentlyUsedFilterValue) => void;
  /** Optional category expanded inline on first render. */
  initialCategory?: string | null;
  /** Large-panel presentation: tooltips above chips, option tooltips below. */
  panel?: boolean;
}

/** Controlled chip-based filter row for the "Frequently used" section. */
export const FrequentlyUsedFilterChips: React.FC<
  FrequentlyUsedFilterChipsProps
> = ({ value, onChange, initialCategory = null, panel = false }) => {
  const { days, algorithm, counting, limit } = value;
  const [active, setActive] = useState<FrequentlyUsedCategory | null>(
    (initialCategory as FrequentlyUsedCategory | null) ?? null,
  );
  const [customOpen, setCustomOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);

  const windowOptions = RAIL_WINDOW_OPTIONS;
  const isPresetWindow = findWindowOption(days) !== undefined;
  const isDefaultWindow = days === DEFAULT_FREQUENTLY_USED_DAYS;
  const windowLabel = isDefaultWindow ? null : windowLabelForDays(days);
  const algorithmLabel =
    algorithm !== DEFAULT_FREQUENTLY_USED_ALGORITHM
      ? FREQUENTLY_USED_ALGORITHM_LABEL[algorithm]
      : null;
  const countingLabel =
    counting !== DEFAULT_FREQUENTLY_USED_COUNTING
      ? COUNTING_LABELS[counting]
      : null;

  const toggle = (category: FrequentlyUsedCategory) =>
    setActive((current) => (current === category ? null : category));

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
        <FilterChip
          label="Time window"
          value={windowLabel}
          tooltip={`Time window — only count activity within this period. Current: ${
            windowLabelForDays(days) ?? "All time"
          }.`}
          tooltipPlacement={panel ? "top" : undefined}
          tooltipArrow={panel}
          selected={active === "window"}
          onClick={() => toggle("window")}
          onClear={() =>
            onChange({ ...value, days: DEFAULT_FREQUENTLY_USED_DAYS })
          }
        />
        <FilterChip
          label="Type"
          value={algorithmLabel}
          tooltip={`Ranking algorithm — how repeated opens are scored. Current: ${
            FREQUENTLY_USED_ALGORITHM_LABEL[algorithm]
          }.`}
          tooltipPlacement={panel ? "top" : undefined}
          tooltipArrow={panel}
          selected={active === "algorithm"}
          onClick={() => toggle("algorithm")}
          onClear={() =>
            onChange({ ...value, algorithm: DEFAULT_FREQUENTLY_USED_ALGORITHM })
          }
        />
        <FilterChip
          label="Counting"
          value={countingLabel}
          tooltip={`Counting repeat opens — ${COUNTING_TOOLTIPS[counting]}`}
          tooltipPlacement={panel ? "top" : undefined}
          tooltipArrow={panel}
          selected={active === "counting"}
          onClick={() => toggle("counting")}
          onClear={() =>
            onChange({ ...value, counting: DEFAULT_FREQUENTLY_USED_COUNTING })
          }
        />
        <FilterChip
          label="Entries"
          value={
            limit !== DEFAULT_FREQUENTLY_USED_RAIL_LIMIT ? `${limit} notes` : null
          }
          tooltip={`Number of notes shown in this section. Current: ${limit}. Click to change.`}
          tooltipPlacement={panel ? "top" : undefined}
          tooltipArrow={panel}
          onClick={() => setLimitOpen(true)}
          onClear={() =>
            onChange({ ...value, limit: DEFAULT_FREQUENTLY_USED_RAIL_LIMIT })
          }
        />
      </Stack>

      {active === "window" && (
        <Stack
          direction="row"
          spacing={1}
          sx={{ mt: 1, flexWrap: "wrap", rowGap: 1 }}
        >
          {windowOptions.map((option) => (
            <OptionChip
              key={option.key}
              label={option.label}
              tooltip={
                option.days === null
                  ? "Count activity across the full history."
                  : `Only count activity within ${option.label.toLowerCase()}.`
              }
              tooltipPlacement={panel ? "bottom" : undefined}
              tooltipArrow={panel}
              selected={days === option.days}
              onClick={() => {
                onChange({ ...value, days: option.days });
                setActive(null);
              }}
            />
          ))}
          <OptionChip
            label={
              isPresetWindow
                ? "Custom"
                : `Custom (${days ?? DEFAULT_FREQUENTLY_USED_DAYS} days)`
            }
            tooltip="Enter a custom number of days in a dialog."
            tooltipPlacement={panel ? "bottom" : undefined}
            tooltipArrow={panel}
            selected={!isPresetWindow}
            onClick={() => setCustomOpen(true)}
          />
        </Stack>
      )}

      {active === "algorithm" && (
        <Stack
          direction="row"
          spacing={1}
          sx={{ mt: 1, flexWrap: "wrap", rowGap: 1 }}
        >
          {ALGORITHM_OPTIONS.map((option) => (
            <OptionChip
              key={option.value}
              label={option.label}
              tooltip={option.tooltip}
              tooltipPlacement={panel ? "bottom" : undefined}
              tooltipArrow={panel}
              selected={algorithm === option.value}
              onClick={() => {
                onChange({ ...value, algorithm: option.value });
                setActive(null);
              }}
            />
          ))}
        </Stack>
      )}

      {active === "counting" && (
        <Stack
          direction="row"
          spacing={1}
          sx={{ mt: 1, flexWrap: "wrap", rowGap: 1 }}
        >
          {(
            [
              "backend_default",
              "unique_per_day",
              "every_call",
            ] as FrequentlyUsedCounting[]
          ).map((option) => (
            <OptionChip
              key={option}
              label={COUNTING_LABELS[option]}
              tooltip={COUNTING_TOOLTIPS[option]}
              tooltipPlacement={panel ? "bottom" : undefined}
              tooltipArrow={panel}
              selected={counting === option}
              onClick={() => {
                onChange({ ...value, counting: option });
                setActive(null);
              }}
            />
          ))}
        </Stack>
      )}

      <NumberFilterDialog
        open={customOpen}
        title="Custom time window"
        description="Only count activity within this many days."
        label="Days"
        min={1}
        max={3650}
        value={days ?? DEFAULT_FREQUENTLY_USED_DAYS ?? 30}
        onCancel={() => setCustomOpen(false)}
        onApply={(next) => {
          onChange({ ...value, days: next });
          setCustomOpen(false);
          setActive(null);
        }}
      />

      <NumberFilterDialog
        open={limitOpen}
        title="Entries shown"
        description="How many frequently-used notes this section shows."
        label="Entries"
        min={MIN_RAIL_LIMIT}
        max={MAX_RAIL_LIMIT}
        value={limit}
        onCancel={() => setLimitOpen(false)}
        onApply={(next) => {
          onChange({ ...value, limit: next });
          setLimitOpen(false);
        }}
      />
    </Box>
  );
};

/** Store-backed adapter used inside the quick-filter modal. */
export const LastUsedFilterPanel: React.FC = () => {
  const days = usePersonalizationSettings((state) => state.lastUsedDays);
  const limit = usePersonalizationSettings((state) => state.lastUsedRailLimit);
  const setDays = usePersonalizationSettings((state) => state.setLastUsedDays);
  const setLimit = usePersonalizationSettings(
    (state) => state.setLastUsedRailLimit,
  );

  return (
    <LastUsedFilterChips
      value={{ days, limit }}
      onChange={(next) => {
        setDays(next.days);
        setLimit(next.limit);
      }}
    />
  );
};

/** Store-backed adapter used inside the quick-filter modal. */
export const FrequentlyUsedFilterPanel: React.FC = () => {
  const days = usePersonalizationSettings((state) => state.frequentlyUsedDays);
  const algorithm = usePersonalizationSettings(
    (state) => state.frequentlyUsedAlgorithm,
  );
  const counting = usePersonalizationSettings(
    (state) => state.frequentlyUsedCounting,
  );
  const limit = usePersonalizationSettings(
    (state) => state.frequentlyUsedRailLimit,
  );
  const setDays = usePersonalizationSettings(
    (state) => state.setFrequentlyUsedDays,
  );
  const setAlgorithm = usePersonalizationSettings(
    (state) => state.setFrequentlyUsedAlgorithm,
  );
  const setCounting = usePersonalizationSettings(
    (state) => state.setFrequentlyUsedCounting,
  );
  const setLimit = usePersonalizationSettings(
    (state) => state.setFrequentlyUsedRailLimit,
  );

  return (
    <FrequentlyUsedFilterChips
      value={{ days, algorithm, counting, limit }}
      onChange={(next) => {
        setDays(next.days);
        setAlgorithm(next.algorithm);
        setCounting(next.counting);
        setLimit(next.limit);
      }}
    />
  );
};

/** True when the frequently-used section is not using its default filters. */
export const hasActiveFrequentlyUsedFilters = (
  state: Pick<
    ReturnType<typeof usePersonalizationSettings.getState>,
    | "frequentlyUsedDays"
    | "frequentlyUsedAlgorithm"
    | "frequentlyUsedCounting"
    | "frequentlyUsedRailLimit"
  >,
): boolean =>
  state.frequentlyUsedDays !== DEFAULT_FREQUENTLY_USED_DAYS ||
  state.frequentlyUsedAlgorithm !== DEFAULT_FREQUENTLY_USED_ALGORITHM ||
  state.frequentlyUsedCounting !== DEFAULT_FREQUENTLY_USED_COUNTING ||
  state.frequentlyUsedRailLimit !== DEFAULT_FREQUENTLY_USED_RAIL_LIMIT;

/** True when the last-used section is not using its default filters. */
export const hasActiveLastUsedFilters = (
  state: Pick<
    ReturnType<typeof usePersonalizationSettings.getState>,
    "lastUsedDays" | "lastUsedRailLimit"
  >,
): boolean =>
  state.lastUsedDays !== DEFAULT_LAST_USED_DAYS ||
  state.lastUsedRailLimit !== DEFAULT_LAST_USED_RAIL_LIMIT;

/** Modal opened from the rail's quick filter button. */
export const LastUsedFilterDialog: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const setDays = usePersonalizationSettings((state) => state.setLastUsedDays);
  const setLimit = usePersonalizationSettings(
    (state) => state.setLastUsedRailLimit,
  );
  const hasActive = usePersonalizationSettings(hasActiveLastUsedFilters);

  const clearAll = () => {
    setDays(DEFAULT_LAST_USED_DAYS);
    setLimit(DEFAULT_LAST_USED_RAIL_LIMIT);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Filter last used</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Pick a time window or change how many notes the section shows.
          </Typography>
          <LastUsedFilterPanel />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={clearAll} disabled={!hasActive}>
          Clear all
        </Button>
        <Button onClick={onClose} variant="contained">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/** Modal opened from the rail's quick filter button. */
export const FrequentlyUsedFilterDialog: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const setDays = usePersonalizationSettings(
    (state) => state.setFrequentlyUsedDays,
  );
  const setAlgorithm = usePersonalizationSettings(
    (state) => state.setFrequentlyUsedAlgorithm,
  );
  const setCounting = usePersonalizationSettings(
    (state) => state.setFrequentlyUsedCounting,
  );
  const setLimit = usePersonalizationSettings(
    (state) => state.setFrequentlyUsedRailLimit,
  );
  const hasActive = usePersonalizationSettings(hasActiveFrequentlyUsedFilters);

  const clearAll = () => {
    setDays(DEFAULT_FREQUENTLY_USED_DAYS);
    setAlgorithm(DEFAULT_FREQUENTLY_USED_ALGORITHM);
    setCounting(DEFAULT_FREQUENTLY_USED_COUNTING);
    setLimit(DEFAULT_FREQUENTLY_USED_RAIL_LIMIT);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Filter frequently used</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Tune the time window, ranking, repeat-open counting, and how many
            notes the section shows.
          </Typography>
          <FrequentlyUsedFilterPanel />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={clearAll} disabled={!hasActive}>
          Clear all
        </Button>
        <Button onClick={onClose} variant="contained">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
};
