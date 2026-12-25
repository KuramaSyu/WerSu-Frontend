import type { SxProps, Theme } from "@mui/material";
import { ToggleButton, Tooltip } from "@mui/material";


// Wraps a ToggleButton in a Tooltip. A disabled button fires no events,
// so MUI's Tooltip needs a span wrapper to still show its title. The
// wrapper only exists while disabled; ToggleButtonGroup sees this
// component (not the span), so selection still works.
export const TippedToggle: React.FC<{
  title: string;
  disabled?: boolean;
  selected?: boolean;
  onClick: () => void;
  value: string;
  ariaLabel: string;
  sx?: SxProps<Theme>;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  children: React.ReactNode;
}> = ({
  title,
  disabled,
  selected,
  onClick,
  value,
  ariaLabel,
  sx,
  onMouseEnter,
  onMouseLeave,
  children,
}) => {
  const button = (
    <ToggleButton
      value={value}
      selected={selected}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      sx={sx}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </ToggleButton>
  );
  return (
    <Tooltip title={title} disableInteractive>
      {disabled ? (
        <span style={{ display: "inline-flex" }}>{button}</span>
      ) : (
        button
      )}
    </Tooltip>
  );
};
