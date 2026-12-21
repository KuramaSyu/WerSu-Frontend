import type { SxProps } from "@mui/material";
import {
  Box,
  Divider,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import type { Theme } from "@mui/material/styles";
import { useThemeStore } from "../../zustand/useThemeStore";
import React from "react";

/** Props for IconTitleSubtitleRow.
 *  Slot-only layout: caller passes icon / title / subtitle; positions stay consistent across every panel. */
export interface IconTitleSubtitleRowProps {
  /** Variant-driven icon rendered to the left of the text block.
   *  Omit (or null) to skip the icon column entirely so icon-less panels sit flush against padding. */
  icon?: React.ReactNode;
  /** Required main title line. */
  title: React.ReactNode;
  /** Render a small bullet dot before the content (used for grouped lists). */
  bullet?: boolean;
  /** Optional trailing element on the title line (count chips, status badges). */
  titleAccessory?: React.ReactNode;
  /** Optional secondary line under the title (descriptions / timestamps). */
  subtitle?: React.ReactNode;
  /** Optional click handler; when set, the row behaves as a button. */
  onClick?: () => void;
  /** Tooltip wrapping the icon; doubles as a developerMode debug surface (pass stringified entry). */
  iconTooltip?: React.ReactNode;
  /** Overlay a tooltip on the row that dumps the raw entry. Caller wires up developerMode; row stays store-free. */
  developerDebug?: React.ReactNode;
  /** Override the clickable area. Defaults to true when onClick is set; pass false to render non-interactive. */
  interactive?: boolean;
  /** Optional colour override for the title text. */
  titleColor?: string;
  /** Extra styles merged into the row surface. */
  sx?: SxProps<Theme>;
}

/** Single row: optional icon (with tooltip) + title + subtitle.
 *  When icon is provided, a Tooltip wraps a small Box (20px column).
 *  When icon is null, the column collapses so icon-less panels sit at the natural padding edge. */
export const IconTitleSubtitleRow: React.FC<IconTitleSubtitleRowProps> = ({
  icon,
  title,
  bullet = false,
  titleAccessory,
  subtitle,
  onClick,
  iconTooltip,
  developerDebug,
  interactive,
  titleColor,
  sx,
}) => {
  const { theme: storeTheme } = useThemeStore();
  // useTheme() picks up the nearest ThemeProvider (PanelSection sets a dimmed theme on not-hover).
  const theme = useTheme();
  const isInteractive = interactive ?? onClick !== undefined;

  const body = (
    <Stack
      direction="row"
      spacing={theme.spacing(1)}
      sx={[
        {
          alignItems: "flex-start",
          cursor: isInteractive ? "pointer" : "default",
          borderRadius: 2,
          px: 1,
          py: 0.5,
          transition: theme.transitions.create(
            ["background-color", "transform"],
            { duration: theme.transitions.duration.short },
          ),
          "&:hover": isInteractive
            ? { backgroundColor: theme.palette.action.hover }
            : undefined,
        },
        ...(Array.isArray(sx) ? sx : sx !== undefined ? [sx] : []),
      ]}
      onClick={onClick}
    >
      {icon !== undefined && icon !== null && (
        <Tooltip title={iconTooltip ?? ""} placement="right">
          <Box
            sx={{
              pt: 0.25,
              display: "flex",
              alignItems: "center",
              color: storeTheme.palette.text.secondary,
            }}
          >
            {icon}
          </Box>
        </Tooltip>
      )}
      {bullet && (
        <Box
          aria-hidden
          sx={{
            width: 4,
            height: 4,
            borderRadius: "50%",
            backgroundColor: "currentColor",
            opacity: 0.55,
            flexShrink: 0,
            alignSelf: "center",
          }}
        />
      )}
      <Box sx={{ flex: 1, minWidth: 0 }} aria-label={"Creation time"}>
        {titleAccessory ? (
          <Stack
            direction="row"
            spacing={0.75}
            sx={{ alignItems: "center", minWidth: 0 }}
          >
            <Typography
              variant="body2"
              sx={{ fontWeight: 600, minWidth: 0, color: titleColor }}
              noWrap
            >
              {title}
            </Typography>
            <Box sx={{ display: "flex", flexShrink: 0 }}>{titleAccessory}</Box>
          </Stack>
        ) : (
          <Typography
            variant="body2"
            sx={{ fontWeight: 600, color: titleColor }}
            noWrap
          >
            {title}
          </Typography>
        )}
        {subtitle && (
          <Typography
            variant="caption"
            color="textSecondary"
            sx={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
    </Stack>
  );

  return developerDebug ? (
    <Tooltip title={developerDebug} placement="right">
      {body}
    </Tooltip>
  ) : (
    body
  );
};

export interface HistoryListGroup {
  key: string;
  label: string;
  rows: ReadonlyArray<unknown>;
}

/** Props for HistoryListPanel.
 *  Caller supplies rows / isLoading / hasError, three messaging strings, and a renderRow callback. */
export interface HistoryListPanelProps {
  /** Row data; pass the resolved entries from your data hook. */
  rows: ReadonlyArray<unknown>;
  /** Optional grouped rows rendered under sticky-looking date headings. */
  groups?: ReadonlyArray<HistoryListGroup>;
  /** Render a single entry as a row. Caller owns icon / title / subtitle. */
  renderRow: (row: unknown, index: number) => React.ReactNode;
  /** Loading flag from the data hook. */
  isLoading: boolean;
  /** Error flag from the data hook. */
  hasError: boolean;
  /** Caption shown while isLoading. */
  loadingText: string;
  /** Caption shown when hasError and not loading. */
  errorText: string;
  /** Caption shown when there are no rows and we are not loading / errored. */
  emptyText: string;
  /** Optional panel title. Pass null to suppress the title bar. */
  title?: string | null;
  /** Vertical spacing multiplier between rows. Defaults to 1. */
  spacing?: number;
  /** Render dividers between ungrouped rows. Defaults to true. */
  dividers?: boolean;
}

/** Generic stacked-history panel. Optional title, three messaging states, stack of caller rows.
 *  Container color reads from active theme's text.secondary so it dims with the surrounding PanelSection on not-hover. */
export const HistoryListPanel: React.FC<HistoryListPanelProps> = ({
  rows,
  groups,
  renderRow,
  isLoading,
  hasError,
  loadingText,
  errorText,
  emptyText,
  title,
  spacing = 1,
  dividers = true,
}) => {
  const theme = useTheme();

  return (
    <Box sx={{ color: theme.palette.text.secondary }}>
      {title !== null && title !== undefined && (
        <Typography
          variant="subtitle2"
          sx={{ fontWeight: 600, mb: theme.spacing(1) }}
        >
          {title}
        </Typography>
      )}
      {isLoading && (
        <Typography variant="body2" color="textSecondary">
          {loadingText}
        </Typography>
      )}
      {hasError && !isLoading && (
        <Typography variant="body2" color="error">
          {errorText}
        </Typography>
      )}
      {!isLoading && !hasError && rows.length === 0 && (
        <Typography variant="body2" color="textSecondary">
          {emptyText}
        </Typography>
      )}
      {groups ? (
        <Stack spacing={1.25}>
          {groups
            .filter((group) => group.rows.length > 0)
            .map((group) => (
              <Box key={group.key}>
                {/* Labels stay flush; the group content is indented and dotted. */}
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    px: 1,
                    pb: 0.25,
                    fontWeight: 600,
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                    color: "inherit",
                    opacity: 0.68,
                  }}
                >
                  {group.label}
                </Typography>
                <Stack spacing={spacing} sx={{ pl: 1 }}>
                  {group.rows.map((row, index) => (
                    <React.Fragment key={index}>
                      {renderRow(row, index)}
                    </React.Fragment>
                  ))}
                </Stack>
              </Box>
            ))}
        </Stack>
      ) : (
        <Stack spacing={spacing} divider={dividers ? <Divider flexItem /> : undefined}>
          {rows.map((row, index) => (
            <React.Fragment key={index}>{renderRow(row, index)}</React.Fragment>
          ))}
        </Stack>
      )}
    </Box>
  );
};
