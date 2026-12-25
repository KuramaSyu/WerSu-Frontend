import {
  Avatar,
  Box,
  IconButton,
  Menu,
  Tooltip,
} from "@mui/material";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { M2 } from "../../statics";
import { useUser } from "../../api/queries/useUser";
import { usePublicRouteReady } from "../../hooks/usePublicRouteReady";
import { usePublicUserStore } from "../../zustand/usePublicUserStore";
import { useThemeStore } from "../../zustand/useThemeStore";
import {
  selectSortedTopBarSlots,
  useTopBarStore,
} from "../../zustand/useTopBarStore";
import { ShelfMenu } from "../TopBar/ShelfMenu";
import { PublicUserAvatar } from "../TopBar/PublicUserAvatar";
import { UserMenu } from "../TopBar/UserMenu";

/**
 * Fixed footer of the left rail -- the only chrome left at the top of
 * the app (the floating top chip is gone).
 *
 * One row, pinned to the bottom of the rail:
 *
 *   - the user avatar (left) + user menu;
 *   - the page/edit actions published through `useTopBarStore`
 *     (save, share, width toggle, overflow menu, ...);
 *   - the shelf switcher (right).
 *
 * It is rendered below the scrolling rail content, so it never moves
 * with the page. The rail is sized wide enough (see each route's
 * `usePanelSize`) that everything fits on a single line.
 */
export const RailBottomDock: React.FC = () => {
  const { theme } = useThemeStore();
  const { pathname } = useLocation();
  // The shelf switcher is a home-screen affordance: home is the
  // shelf/books overview, so switching shelves there changes the
  // canvas. Everywhere else shelf selection lives in the user menu.
  const showShelfSwitcher = pathname === "/";
  const { data: user } = useUser();
  const { isPublic } = usePublicRouteReady({ timeoutMs: 0 });
  // Anonymous viewers on a public share have no Discord profile, so the
  // avatar falls back to the generated public handle's initials.
  const isAnonymousPublic = isPublic && !user;
  const publicUserName = usePublicUserStore((s) => s.name);

  // Same registry the top chip used to consume. Routes that contribute
  // actions (e.g. the note page's save/share toolbar) mount them here.
  const slotEntries = useTopBarStore((s) => s.slots);
  const sortedSlots = selectSortedTopBarSlots(slotEntries);

  const [userMenuAnchor, setUserMenuAnchor] = useState<HTMLElement | null>(
    null,
  );

  const userLabel = isAnonymousPublic
    ? publicUserName
    : user
      ? user.username
      : "Open user menu";

  return (
    <Box
      sx={{
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        gap: M2,
        px: M2,
        py: 0.5,
        backgroundColor: "transparent",
        // Slightly tighter icon buttons so the whole row (avatar, save,
        // share, width, overflow + shelf) fits inside the narrowest
        // rail on one line.
        "& .MuiSvgIcon-root": { fontSize: "1.35rem" },
        "& .MuiIconButton-root": { p: 0.5 },
      }}
    >
      {/* Avatar only (no username / status text), leftmost. Opens the
        same user menu the old top chip hosted. */}
      <Tooltip title={userLabel} arrow>
        <IconButton
          onClick={(e) => setUserMenuAnchor(e.currentTarget)}
          size="small"
          aria-label="Open user menu"
          sx={{
            flexShrink: 0,
            p: 0.25,
            borderRadius: "50%",
            "&:hover": { backgroundColor: theme.palette.action.hover },
          }}
        >
          {isAnonymousPublic ? (
            <PublicUserAvatar size={36} fontSize={14} />
          ) : (
            <Avatar
              sx={{ width: 36, height: 36 }}
              src={user ? user.getAvatarUrl() : undefined}
              alt={user ? user.username : ""}
            />
          )}
        </IconButton>
      </Tooltip>

      {/* Page / editor actions, right-aligned before the shelf trigger.
        No wrapping: the rail width is chosen so they all fit. */}
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 0.5,
        }}
      >
        {sortedSlots.map(({ id, Component }) => (
          <Box key={id} sx={{ display: "flex" }}>
            <Component />
          </Box>
        ))}
      </Box>

      {/* Shelf switcher, home screen only. Shows the active shelf's
        name next to the button. */}
      {showShelfSwitcher && (
        <Box sx={{ flexShrink: 1, minWidth: 0, display: "flex" }}>
          <ShelfMenu iconOnly showLabel openUpwards />
        </Box>
      )}

      <Menu
        anchorEl={userMenuAnchor}
        open={Boolean(userMenuAnchor)}
        onClose={() => setUserMenuAnchor(null)}
        // Opens upward from the rail footer so the menu never covers
        // the profile it belongs to.
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{
          // The menu body paints its own elevated paper, so drop the
          // MenuList padding that would expose the outer surface as
          // stripes along the top and bottom edges.
          list: { sx: { p: 0 } },
          paper: {
            sx: {
              mb: 1,
              minWidth: 300,
              borderRadius: 2,
              border: "1px solid",
              borderColor: "divider",
              overflow: "hidden",
            },
          },
        }}
      >
        <UserMenu onRequestClose={() => setUserMenuAnchor(null)} />
      </Menu>
    </Box>
  );
};
