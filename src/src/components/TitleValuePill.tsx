import { Box, Paper, Typography } from "@mui/material";
import { useThemeStore } from "../zustand/useThemeStore";

/**
 * Pill with a title capsule cut into an elevated value surface.
 *
 * The outer container is a paper surface at elevation 15. The title capsule
 * sits on top at elevation 2 and overlaps the value side, so its rounded
 * right edge reads as a cut-out in the value rather than as a second pill
 * beside it. The value text then runs to the right edge on the outer surface.
 *
 * Elevation colours are resolved through `theme.elevate(..., level)` (the
 * custom theme's blend of `background.paper` with MUI's elevation overlay
 * curve, active in dark mode) and applied as solid backgrounds. Paper's own
 * `--Paper-overlay` gradient is suppressed so the tint is not applied twice.
 * Box shadows are applied in light mode only; dark mode relies solely on the
 * elevated surface tint.
 *
 * Sizes map to MUI's `Typography` variants and trim padding proportionally:
 *   - `small` (default) -> caption title + body2 value, pill stays a single text-line tall
 *   - `medium` -> body2 title + body1 value, more breathing room
 *   - `large` -> subtitle1 title + h6 value, for prominent inline summaries
 *
 * Set `inline` to render the pill as an inline-flex span so it can sit inside
 * a sentence without breaking the paragraph into block-level rows.
 */
export type TitleValuePillSize = "small" | "medium" | "large";

export interface TitleValuePills {
  title: string;
  value: string;
  size?: TitleValuePillSize;
  inline?: boolean;
}

const TITLE_VARIANT_BY_SIZE: Record<
  TitleValuePillSize,
  "caption" | "body2" | "subtitle1"
> = {
  small: "caption",
  medium: "body2",
  large: "subtitle1",
};

const VALUE_VARIANT_BY_SIZE: Record<
  TitleValuePillSize,
  "body2" | "body1" | "h6"
> = {
  small: "body2",
  medium: "body1",
  large: "h6",
};

const TITLE_PX_BY_SIZE: Record<TitleValuePillSize, number> = {
  small: 0.75,
  medium: 1,
  large: 1,
};

const VALUE_PX_BY_SIZE: Record<TitleValuePillSize, number> = {
  small: 0.75,
  medium: 1,
  large: 1,
};

const VALUE_PY_BY_SIZE: Record<TitleValuePillSize, number> = {
  small: 0.5,
  medium: 0.5,
  large: 0.5,
};

export const TitleValuePill: React.FC<TitleValuePills> = ({
  title,
  value,
  size = "small",
  inline = false,
}) => {
  const { theme } = useThemeStore();
  const component = inline ? "span" : "div";
  const paper = theme.palette.background.paper;
  const valueBackground = theme.elevate(paper, 15);
  const titleBackground = theme.elevate(paper, 2);
  const shadowElevation = (level: number) =>
    theme.palette.mode === "light" ? level : 0;

  return (
    <Paper
      component={component}
      elevation={shadowElevation(15)}
      sx={{
        display: inline ? "inline-flex" : "flex",
        verticalAlign: inline ? "middle" : undefined,
        alignItems: "stretch",
        borderRadius: 999,
        overflow: "hidden",
        backgroundColor: valueBackground,
        backgroundImage: "none",
        color: theme.palette.text.primary,
        mx: inline ? 0.25 : 0,
      }}
    >
      <Paper
        component={component}
        elevation={shadowElevation(2)}
        sx={{
          position: "relative",
          zIndex: 1,
          display: "inline-flex",
          alignItems: "center",
          flexShrink: 0,
          px: TITLE_PX_BY_SIZE[size],
          borderRadius: 999,
          backgroundColor: titleBackground,
          backgroundImage: "none",
          color: theme.palette.text.primary,
        }}
      >
        <Typography
          variant={TITLE_VARIANT_BY_SIZE[size]}
          sx={{ textTransform: "capitalize", lineHeight: 1.4, fontWeight: 600 }}
        >
          {title}
        </Typography>
      </Paper>
      <Box
        component={component}
        sx={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          px: VALUE_PX_BY_SIZE[size],
          py: VALUE_PY_BY_SIZE[size],
        }}
      >
        <Typography
          variant={VALUE_VARIANT_BY_SIZE[size]}
          component="span"
          sx={{ lineHeight: 1 }}
        >
          {value}
        </Typography>
      </Box>
    </Paper>
  );
};
