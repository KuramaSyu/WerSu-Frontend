import {
  Children,
  isValidElement,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  Box,
  Collapse,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  alpha,
} from "@mui/material";
import type { IconButtonProps, TooltipProps } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

export interface SectionQuickActionProps {
  /** Icon rendered inside the action button. */
  icon: ReactNode;
  /** Accessible label and tooltip text. */
  label: string;
  /** Click handler. The event is stopped so a collapsible header does not toggle. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Highlight the action as currently active (e.g. an open filter). */
  active?: boolean;
  /** Disable the action. */
  disabled?: boolean;
  /** Button colour. Defaults to `default`. */
  color?: IconButtonProps["color"];
  /** Tooltip placement. Defaults to `bottom`. */
  tooltipPlacement?: TooltipProps["placement"];
  /** IconButton size. Defaults to `small`. */
  size?: IconButtonProps["size"];
}

/**
 * A compact icon action rendered in a rail section's header.
 *
 * Place one or more `SectionQuickAction`s as direct children of a
 * `RailSection` / `Section`: the section pulls them out of the body and
 * renders them in the header, in order. They can also be passed through
 * the section's `quickActions` prop.
 */
export const SectionQuickAction: React.FC<SectionQuickActionProps> = ({
  icon,
  label,
  onClick,
  active = false,
  disabled = false,
  color = "default",
  tooltipPlacement = "bottom",
  size = "small",
}) => {
  return (
    <Tooltip title={label} placement={tooltipPlacement}>
      <span>
        <IconButton
          size={size}
          aria-label={label}
          disabled={disabled}
          color={active ? "primary" : color}
          onClick={(event) => {
            event.stopPropagation();
            onClick?.(event);
          }}
          sx={
            active
              ? {
                  backgroundColor: (theme) =>
                    alpha(
                      theme.palette.primary.main,
                      theme.palette.mode === "dark" ? 0.2 : 0.12,
                    ),
                }
              : undefined
          }
        >
          {icon}
        </IconButton>
      </span>
    </Tooltip>
  );
};

export interface RailSectionProps {
  /** Section title. */
  title: string;
  /** Optional one-line summary under the title. */
  description?: string;
  /** Optional icon rendered in the tinted tile. */
  icon?: ReactNode;
  /** Optional control rendered before the collapse toggle. */
  titleAction?: ReactNode;
  /** Optional quick actions rendered in the header. */
  quickActions?: ReactNode;
  /** Section body. Any direct `SectionQuickAction` children are lifted into the header. */
  children: ReactNode;
  /** Allow collapsing the body via the header. Defaults to false. */
  collapsible?: boolean;
  /** Initial expanded state when collapsible. Defaults to true. */
  defaultExpanded?: boolean;
}

/**
 * Flat section used by the left rails.
 *
 * The section owns no surface of its own: it sits directly on the rail
 * canvas. Neither the header nor the body paints a background, so section
 * titles read directly against the normal rail background, and the icons
 * keep their primary tint.
 *
 * Quick actions can be declared inline as `SectionQuickAction` children:
 *
 * ```tsx
 * <Section title="Last used" icon={<HistoryIcon />}>
 *   <SectionQuickAction label="Filter" icon={<FilterListIcon />} onClick={...} />
 *   <SectionQuickAction label="Open large panel" icon={<ChevronRightIcon />} onClick={...} />
 *   <LastUsedPanel />
 * </Section>
 * ```
 */
export const RailSection: React.FC<RailSectionProps> = ({
  title,
  description,
  icon,
  titleAction,
  quickActions,
  children,
  collapsible = false,
  defaultExpanded = true,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const bodyVisible = !collapsible || expanded;
  const toggle = collapsible
    ? () => setExpanded((current) => !current)
    : undefined;

  const quickActionChildren: ReactNode[] = [];
  const bodyChildren: ReactNode[] = [];
  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === SectionQuickAction) {
      quickActionChildren.push(child);
    } else {
      bodyChildren.push(child);
    }
  });

  const hasQuickActions =
    quickActions !== undefined || quickActionChildren.length > 0;

  return (
    <Box
      component="section"
      sx={{
        minWidth: 0,
        backgroundColor: "transparent",
        overflow: "hidden",
      }}
    >
      <Box
        onClick={toggle}
        sx={{
          px: 1.5,
          py: 1.25,
          cursor: collapsible ? "pointer" : "default",
          borderBottom: bodyVisible ? "1px solid" : 0,
          borderColor: "divider",
        }}
      >
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
          {icon !== undefined && (
            <Box
              aria-hidden
              sx={{
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
                width: 36,
                height: 36,
                borderRadius: 1.5,
                color: "primary.main",
                backgroundColor: (theme) =>
                  alpha(
                    theme.palette.primary.main,
                    theme.palette.mode === "dark" ? 0.16 : 0.1,
                  ),
                "& svg": { fontSize: 22 },
              }}
            >
              {icon}
            </Box>
          )}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              component="h3"
              variant="subtitle1"
              sx={{ fontWeight: 600, lineHeight: 1.35 }}
            >
              {title}
            </Typography>
            {description !== undefined && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", lineHeight: 1.45 }}
              >
                {description}
              </Typography>
            )}
          </Box>
          {hasQuickActions && (
            <Stack
              direction="row"
              spacing={0.25}
              sx={{ flexShrink: 0, alignItems: "center" }}
            >
              {quickActions}
              {quickActionChildren}
            </Stack>
          )}
          {titleAction !== undefined && (
            <Box sx={{ flexShrink: 0 }}>{titleAction}</Box>
          )}
          {collapsible && (
            <IconButton
              size="small"
              aria-label={`${expanded ? "Collapse" : "Expand"} ${title}`}
              aria-expanded={expanded}
              onClick={(event) => {
                event.stopPropagation();
                setExpanded((current) => !current);
              }}
              sx={{ flexShrink: 0 }}
            >
              <ExpandMoreIcon
                fontSize="small"
                sx={{
                  transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                  transition: (theme) =>
                    theme.transitions.create("transform", {
                      duration: theme.transitions.duration.shortest,
                    }),
                }}
              />
            </IconButton>
          )}
        </Stack>
      </Box>
      {collapsible ? (
        <Collapse in={expanded} timeout="auto" unmountOnExit>
          <Box sx={{ px: 1.5, py: 1 }}>{bodyChildren}</Box>
        </Collapse>
      ) : (
        <Box sx={{ px: 1.5, py: 1 }}>{bodyChildren}</Box>
      )}
    </Box>
  );
};

/** Friendly alias for `RailSection`. */
export const Section = RailSection;
export type SectionProps = RailSectionProps;
