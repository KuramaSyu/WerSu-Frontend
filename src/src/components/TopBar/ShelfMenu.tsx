import React, { useState } from "react";
import { Box, Button, IconButton, Menu, Tooltip } from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import ShelvesIcon from "@mui/icons-material/Shelves";
import { M1, M2 } from "../../statics";
import { useThemeStore } from "../../zustand/useThemeStore";
import { ShelfCreateDialog } from "./ShelfCreateDialog";
import { ShelfMenuList } from "./ShelfMenuList";
import { useShelfSelection } from "./useShelfSelection";

export interface ShelfMenuProps {
  /** Render only the shelves icon (tooltip carries the active name). */
  iconOnly?: boolean;
  /** With `iconOnly`, show the active shelf's name next to the icon button. */
  showLabel?: boolean;
  /**
   * Open the menu above the trigger instead of below it. The rail's
   * fixed bottom dock sits at the bottom edge of the viewport, so a
   * downward menu has nowhere to go and overlaps its own icon. Uses the
   * same upward anchoring as the profile menu.
   */
  openUpwards?: boolean;
}

// Shelf selector next to the WerSu wordmark.
// Reads shelves through `useShelfSelection`, stores the pick in
// `useSelectedShelfStore`. The option rows themselves are shared with
// the mobile user menu's Shelf section.
const ShelfMenuImpl: React.FC<ShelfMenuProps> = ({
  iconOnly = false,
  showLabel = false,
  openUpwards = false,
}) => {
  const { theme } = useThemeStore();
  const { activeShelf } = useShelfSelection();

  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const open = Boolean(anchor);

  const handleOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchor(event.currentTarget);
  };
  const handleClose = () => {
    setAnchor(null);
  };
  const handleAddShelf = () => {
    handleClose();
    setIsCreateOpen(true);
  };

  const buttonLabel = activeShelf
    ? activeShelf.display_name || activeShelf.slug || "Shelf"
    : "All shelves";

  const trigger = iconOnly ? (
    showLabel ? (
      <Button
        onClick={handleOpen}
        size="small"
        variant="text"
        color="inherit"
        startIcon={<ShelvesIcon fontSize="small" />}
        endIcon={<KeyboardArrowDownIcon fontSize="small" />}
        aria-label="Select shelf"
        aria-haspopup="menu"
        sx={{
          textTransform: "none",
          fontWeight: 500,
          fontSize: theme.typography.body1.fontSize,
          color: theme.palette.text.primary,
          px: 0.75,
          minWidth: 0,
          maxWidth: "100%",
          borderRadius: 1.5,
          backgroundColor: "transparent",
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
          },
          "& .MuiButton-startIcon": {
            mr: 0.5,
            ml: 0,
          },
          "& .MuiButton-endIcon": {
            ml: 0.25,
          },
        }}
      >
        <Box
          component="span"
          sx={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {buttonLabel}
        </Box>
      </Button>
    ) : (
      <Tooltip title={`Shelf: ${buttonLabel}`}>
        <IconButton
          onClick={handleOpen}
          size="small"
          aria-label="Select shelf"
          aria-haspopup="menu"
          sx={{
            p: 0.75,
            borderRadius: 1.5,
            color: theme.palette.text.primary,
            "&:hover": {
              backgroundColor: theme.palette.action.hover,
            },
          }}
        >
          <ShelvesIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    )
  ) : (
    <Button
      onClick={handleOpen}
      size="small"
      variant="text"
      color="inherit"
      startIcon={<ShelvesIcon fontSize="small" />}
      endIcon={<KeyboardArrowDownIcon fontSize="small" />}
      aria-label="Select shelf"
      aria-haspopup="menu"
      sx={{
        textTransform: "none",
        fontWeight: 500,
        fontSize: theme.typography.body1.fontSize,
        color: theme.palette.text.primary,
        px: M2,
        minWidth: 0,
        borderRadius: 1.5,
        backgroundColor: "transparent",
        "&:hover": {
          backgroundColor: theme.palette.action.hover,
        },
        // Cap so a long name does not push the centred search bar off-axis.
        maxWidth: "16rem",
        "& .MuiButton-endIcon": {
          ml: M1,
        },
      }}
    >
      <Box
        component="span"
        sx={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {buttonLabel}
      </Box>
    </Button>
  );

  return (
    <>
      {trigger}

      <Menu
        anchorEl={anchor}
        open={open}
        onClose={handleClose}
        anchorOrigin={{
          vertical: openUpwards ? "top" : "bottom",
          horizontal: "left",
        }}
        transformOrigin={{
          vertical: openUpwards ? "bottom" : "top",
          horizontal: "left",
        }}
        slotProps={{
          paper: {
            sx: {
              ...(openUpwards ? { mb: 1 } : { mt: 1 }),
              width: 320,
              maxWidth: "calc(100vw - 2rem)",
              borderRadius: 2,
              border: "1px solid",
              borderColor: "divider",
              overflow: "hidden",
              py: 0.75,
            },
          },
        }}
      >
        <ShelfMenuList
          onPick={handleClose}
          onNavigate={handleClose}
          onAddShelf={handleAddShelf}
        />
      </Menu>

      {isCreateOpen && (
        <ShelfCreateDialog
          open={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
    </>
  );
};

export const ShelfMenu = React.memo(ShelfMenuImpl);
export default ShelfMenu;
