import { Chip, Tooltip, useTheme } from "@mui/material";
import type { TooltipProps } from "@mui/material";
import { blendAgainstContrast } from "../utils/blendWithContrast";

/** Shared height for the filter pills and their selected-value chips. */
export const FILTER_PILL_HEIGHT = 28.75;

export interface FilterChipProps {
  /** Category label shown while the filter has no value. */
  label: React.ReactNode;
  /** Current filter value. When set, it replaces the label and shows a clear icon. */
  value?: string | null;
  /** Optional tooltip explaining the filter and/or its current value. */
  tooltip?: string;
  /** Placement for the tooltip. Defaults to `top`. */
  tooltipPlacement?: TooltipProps["placement"];
  /** Show an arrow on the tooltip. Defaults to false. */
  tooltipArrow?: boolean;
  /** Called when the clear (X) icon is clicked. */
  onClear?: () => void;
  /** Click handler for the chip itself, e.g. to toggle the filter options. */
  onClick?: () => void;
  /** Whether the filter's options are open. Fills the chip with the accent colour. */
  selected?: boolean;
  /** Accent colour for the border and the selected/value fill. */
  accentColor?: string;
}

/**
 * Filter pill that shows a category label until the filter has a value.
 * With a value it displays that value instead and adds an X that clears it.
 * The pill keeps the same height and solid 1px border in both states.
 */
export const FilterChip: React.FC<FilterChipProps> = ({
  label,
  value,
  tooltip,
  tooltipPlacement = "top",
  tooltipArrow = false,
  onClear,
  onClick,
  selected = false,
  accentColor,
}) => {
  const theme = useTheme();
  const accent = accentColor ?? theme.palette.primary.main;
  const hasValue = value !== undefined && value !== null && value !== "";
  const contrastText = theme.palette.getContrastText(accent);
  // A chip carrying a value is always filled; the category-only pill is
  // filled only while its options are open.
  const filled = selected || hasValue;

  const chip = (
    <Chip
      label={hasValue ? value : label}
      size="small"
      clickable={Boolean(onClick)}
      onClick={onClick}
      onDelete={hasValue ? onClear : undefined}
      sx={{
        height: FILTER_PILL_HEIGHT,
        border: `1px solid ${accent}`,
        color: filled ? contrastText : accent,
        backgroundColor: filled ? accent : "transparent",
        "&:hover": {
          backgroundColor: filled
            ? blendAgainstContrast(accent, theme, 0.2)
            : theme.alpha(accent, 0.08),
          borderColor: blendAgainstContrast(accent, theme, 0.3),
        },
        "& .MuiChip-label": { px: 1.25 },
        "& .MuiChip-deleteIcon": {
          color: "inherit",
          opacity: 0.8,
          "&:hover": { color: "inherit", opacity: 1 },
        },
      }}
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
