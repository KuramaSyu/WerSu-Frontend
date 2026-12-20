import type { ReactNode } from "react";
import {
  Box,
  Divider,
  IconButton,
  Stack,
  SwipeableDrawer,
  Typography,
  alpha,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import type { Theme } from "@mui/material/styles";

export interface SectionDetailDrawerProps {
  /** Whether the large section panel is open. */
  open: boolean;
  /** Called when the drawer should close (backdrop tap, swipe, close button). */
  onClose: () => void;
  /** Section title shown in the drawer header. */
  title: string;
  /** Optional icon shown next to the title. */
  icon?: ReactNode;
  /** Optional filter controls rendered under the header. */
  filters?: ReactNode;
  /** Main section body rendered in the large view. */
  children: ReactNode;
}

const DRAWER_WIDTH = {
  xs: "100vw",
  sm: "min(92vw, 34rem)",
  md: "clamp(26rem, 42vw, 44rem)",
} as const;

/**
 * Large right-side presentation of a rail section.
 *
 * Uses MUI's `SwipeableDrawer` anchored to the right so it slides in from
 * the side and can be dismissed with a leftward swipe, a backdrop tap, or
 * the close button. Filter controls live in a dedicated strip above the
 * scrollable section body, giving the section room for every option while
 * keeping the body itself uncluttered.
 */
export const SectionDetailDrawer: React.FC<SectionDetailDrawerProps> = ({
  open,
  onClose,
  title,
  icon,
  filters,
  children,
}) => {
  return (
    <SwipeableDrawer
      anchor="right"
      open={open}
      onOpen={() => {
        // The drawer is opened explicitly from the section action; swipe-to-open
        // is disabled so it never gets in the way of rail gestures.
      }}
      onClose={onClose}
      disableSwipeToOpen
      swipeAreaWidth={48}
      slotProps={{
        paper: {
          sx: {
            width: DRAWER_WIDTH,
            maxWidth: "100vw",
            backgroundColor: (theme: Theme) =>
              theme.palette.background.default,
            borderLeft: "1px solid",
            borderColor: "divider",
            boxShadow: 8,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          },
        },
        backdrop: {
          sx: {
            backgroundColor: (theme: Theme) =>
              alpha(theme.palette.common.black, 0.45),
          },
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
        }}
      >
        <Stack
          direction="row"
          spacing={1.25}
          sx={{
            alignItems: "center",
            px: 2,
            py: 1.5,
            flexShrink: 0,
          }}
        >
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
          <Typography
            component="h2"
            variant="h6"
            sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}
          >
            {title}
          </Typography>
          <IconButton
            aria-label={`Close ${title} large panel`}
            onClick={onClose}
            size="small"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>

        {filters !== undefined && (
          <>
            <Divider />
            <Box
              sx={{
                px: 2,
                py: 1.25,
                flexShrink: 0,
              }}
            >
              {filters}
            </Box>
          </>
        )}

        <Divider />
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            px: 2,
            py: 2,
            scrollbarWidth: "thin",
          }}
        >
          {children}
        </Box>
      </Box>
    </SwipeableDrawer>
  );
};
