import { Stack, Typography, type SxProps, type Theme } from "@mui/material";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { formatRelativeTime, type RelativeTimeFormat } from "../utils/compactRelativeTime";

export interface CompactRelativeTimeProps {
  value: string | number | Date;
  className?: string;
  variant?: React.ComponentProps<typeof Typography>["variant"];
  color?: React.ComponentProps<typeof Typography>["color"];
  sx?: SxProps<Theme>;
  iconSx?: SxProps<Theme>;
  /** `compact` renders `3d`; `full` renders `3 days`. Defaults to `compact`. */
  format?: RelativeTimeFormat;
}

/**
 * Clock icon + compact relative age (e.g. `5min`, `2h`, `3d`).
 * Shared by note cards, list rows and book cards so every timestamp
 * reads the same and does not fall back to prose like "about 5 minutes ago".
 */
export const CompactRelativeTime: React.FC<CompactRelativeTimeProps> = ({
  value,
  className,
  variant = "caption",
  color,
  sx,
  iconSx,
  format = "compact",
}) => {
  const label = formatRelativeTime(value, format);
  if (!label) {
    return null;
  }

  return (
    <Stack
      component="span"
      direction="row"
      spacing={0.5}
      className={className}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        minWidth: 0,
        verticalAlign: "middle",
      }}
    >
      <ScheduleIcon
        sx={[
          { fontSize: "1em", color: "inherit", flexShrink: 0 },
          ...(Array.isArray(iconSx) ? iconSx : iconSx ? [iconSx] : []),
        ]}
      />
      <Typography
        component="span"
        variant={variant}
        color={color}
        sx={[{ whiteSpace: "nowrap" }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
      >
        {label}
      </Typography>
    </Stack>
  );
};

export default CompactRelativeTime;
