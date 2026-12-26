import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box, Stack, Typography, type SxProps, type Theme } from "@mui/material";
import { alpha } from "@mui/material/styles";
import FolderIcon from "@mui/icons-material/Folder";
import { useAllDirectoriesQuery } from "../../api/queries/directoryQueries";
import { useFavouritesStore } from "../../zustand/useFavouritesStore";
import { useDirectoryTreeStore } from "../../zustand/useDirectoryTreeStore";
import { useSelectedShelfStore } from "../../zustand/useSelectedShelfStore";
import { M3, M4, M5 } from "../../statics";
import { useThemeStore } from "../../zustand/useThemeStore";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { FolderCard } from "./FolderCard";
import { FolderCardView, type CardSize } from "./FolderCardView";

export interface AllDirectoriesProps {
  /** Visual size preset for the rendered cards. Defaults to small. */
  size?: CardSize;
}

// Grid gap scales with the card size: smaller cards sit closer so a
// full row stays visually tight; larger cards get a wider gap.
const SIZE_TO_GAP: Record<CardSize, string> = {
  small: M3,
  medium: M4,
  large: M5,
};

// How many card rows stay visible before the grid becomes vertically
// scrollable. Extra-wide screens fit one more row.
const VISIBLE_ROWS_NON_XL = 2;
const VISIBLE_ROWS_XL = 3;

/**
 * Caps a grid/flex container's height to `maxRows` visual rows and enables
 * vertical scrolling once more rows would render. Measuring the rendered
 * cards keeps this correct for both fixed-size desktop cards and fluid
 * mobile cards whose height follows the column width.
 */
const useRowScrollLimit = (
  containerRef: React.RefObject<HTMLDivElement | null>,
  maxRows: number,
  deps: React.DependencyList,
) => {
  const [maxHeight, setMaxHeight] = useState<number>();

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const measure = () => {
      const cards = Array.from(
        container.querySelectorAll<HTMLElement>(".MuiCard-root"),
      );
      // Group cards into visual rows by their top offset. Grid/flex DOM
      // order is row-major, so a changed top offset starts a new row.
      const rowTops: number[] = [];
      for (const card of cards) {
        const top = card.offsetTop;
        if (
          rowTops.length === 0 ||
          Math.abs(top - rowTops[rowTops.length - 1]) > 1
        ) {
          rowTops.push(top);
        }
      }

      if (rowTops.length <= maxRows) {
        setMaxHeight(undefined);
        return;
      }

      const rowGap = parseFloat(getComputedStyle(container).rowGap) || 0;
      // The top of the first hidden row marks the bottom of the last
      // visible row plus the gap between them, so subtract that gap.
      const nextMaxHeight = rowTops[maxRows] - rowGap;
      setMaxHeight((prev) => (prev === nextMaxHeight ? prev : nextMaxHeight));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    container
      .querySelectorAll<HTMLElement>(".MuiCard-root")
      .forEach((card) => observer.observe(card));
    return () => observer.disconnect();
    // deps lets callers re-measure when rendered cards change; measure only
    // depends on the ref and maxRows otherwise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, maxRows, ...deps]);

  return maxHeight;
};

/**
 * Lists every root-level directory the user can see, except the ones
 * already pinned as favourites in FavouriteDirectories.
 *
 * Fetches the full directory list (the request is shared with the rest
 * of the app via react-query) and filters to entries whose parent_id
 * is unset.
 */
export const AllDirectories: React.FC<AllDirectoriesProps> = ({
  size = "small",
}) => {
  const { list: directories, isLoading } = useAllDirectoriesQuery();
  const favouriteIds = useFavouritesStore((s) => s.directories);
  const selectedShelfId = useSelectedShelfStore((s) => s.selectedShelfId);
  // tree is rebuilt by useDirectoryTreeSync whenever the directory
  // list or the active shelf id change; consumers read it here to
  // decide whether a directory belongs on the active shelf.
  const tree = useDirectoryTreeStore((s) => s.tree);
  const isDirectoryOnShelf = useDirectoryTreeStore((s) => s.isDirectoryOnShelf);
  const { theme } = useThemeStore();
  const { isMobile, isXL } = useBreakpoint();
  const gridRef = useRef<HTMLDivElement>(null);

  // On mobile, force exactly three tiles per row and let each one fill
  // its column (see `fluid` below) so the grid stays tidy at any width.
  // Wider screens keep the wrapping flex layout with fixed-size cards.
  const gridSx: SxProps<Theme> = isMobile
    ? {
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: M3,
        alignItems: "start",
      }
    : {
        display: "flex",
        flexWrap: "wrap",
        gap: SIZE_TO_GAP[size],
      };

  // Root-level directories that are not pinned as favourites and, when
  // a shelf is selected, sit on (or transitively descend from) it.
  // Reading from the precomputed tree keeps this filter O(1) per row.
  const visibleDirectories = useMemo(() => {
    if (!directories) {
      return [];
    }
    return directories.filter(
      (d) =>
        (d.parent_dir_ids === undefined || d.parent_dir_ids.length === 0) &&
        !favouriteIds[d.id] &&
        isDirectoryOnShelf(d.id, selectedShelfId ?? ""),
    );
  }, [directories, favouriteIds, selectedShelfId, isDirectoryOnShelf, tree]);

  const maxVisibleRows = isXL ? VISIBLE_ROWS_XL : VISIBLE_ROWS_NON_XL;
  // Re-measure whenever the rendered set or breakpoint/layout changes.
  const scrollMaxHeight = useRowScrollLimit(gridRef, maxVisibleRows, [
    isLoading,
    visibleDirectories.length,
    isMobile,
    size,
  ]);

  if (isLoading) {
    return (
      <Box sx={gridSx}>
        {Array.from({ length: isMobile ? 6 : 4 }).map((_, index) => (
          <FolderCardView
            key={`skeleton-${index}`}
            displayName=""
            loading
            size={size}
            fluid={isMobile}
          />
        ))}
      </Box>
    );
  }

  if (visibleDirectories.length === 0) {
    return (
      <Stack
        direction="row"
        spacing={M3}
        sx={{ alignItems: "center", color: theme.palette.text.secondary }}
      >
        <FolderIcon fontSize="small" />
        <Typography variant="body2">
          No other books. Create one from the Actions panel, or unstar a
          favourite to see it here.
        </Typography>
      </Stack>
    );
  }

  return (
    <Box
      ref={gridRef}
      sx={{
        ...gridSx,
        position: "relative",
        ...(scrollMaxHeight !== undefined
          ? {
              maxHeight: scrollMaxHeight,
              overflowY: "scroll",
              overflowX: "hidden",
              scrollbarGutter: "stable",
              scrollbarWidth: "thin",
              scrollbarColor: `${alpha(theme.palette.text.secondary, 0.5)} transparent`,
              "&::-webkit-scrollbar": { width: 8 },
              "&::-webkit-scrollbar-track": {
                backgroundColor: alpha(theme.palette.text.primary, 0.06),
                borderRadius: 4,
              },
              "&::-webkit-scrollbar-thumb": {
                backgroundColor: alpha(theme.palette.text.secondary, 0.5),
                borderRadius: 4,
              },
            }
          : {}),
      }}
    >
      {visibleDirectories.map((d) => (
        <FolderCard
          key={d.id}
          directoryId={d.id}
          size={size}
          fluid={isMobile}
        />
      ))}
    </Box>
  );
};
