import React, { useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import AutoStoriesIcon from "@mui/icons-material/AutoStories";
import StarIcon from "@mui/icons-material/Star";
import TuneIcon from "@mui/icons-material/Tune";
import {
  usePanelSize,
  useLeftPanel,
  useRightPanel,
} from "../../LayoutProvider";
import { M2, M3 } from "../../statics";
import { CreateNote } from "../MainPage/CreateNote";
import { CreateDirectoryModal } from "../MainPage/CreateDirectory";
import { FavouriteDirectories } from "./FavouriteDirectories";
import { AllDirectories } from "./AllDirectories";
import { HomeGreeting } from "./HomeGreeting";
import { HomeLeftPanel } from "./HomeLeftPanel";
import { NotesTabs } from "./NotesTabs";
import { QuickCaptureWidget } from "./QuickCaptureWidget";
import { HomeLayoutConfigurator } from "./HomeLayoutConfigurator";
import { layoutHomeWidgets, type HomeWidgetId } from "./homeLayout";
import { useHomeLayoutStore } from "../../zustand/useHomeLayoutStore";
import { useNotesByScope } from "../../api/queries/useNotesByScope";
import {
  orderNotesByRecency,
  useRecentNoteActivityOrder,
} from "../../api/queries/recentNoteActivity";
import { useCreateModalsFromUrl } from "../../hooks/useCreateModalsFromUrl";
import { usePageHoldShortcuts } from "../../hooks/usePageHoldShortcuts";
import { HoldKeyActionBar } from "../../components/HoldKeyActionBar";
import { CreateActions } from "../../components/CreateActions";
import { Modal } from "../../components/Modal";
import { useHomeDevice } from "../../hooks/useHomeDevice";

/** Fixed height of one template-grid row on desktop/tablet. */
const HOME_GRID_ROW_HEIGHT = 220;

/** Home page: configurable widget grid plus the history left rail. */
export const HomePage: React.FC = () => {
  const [createNoteOpen, setCreateNoteOpen] = useState(false);
  const [createDirectoryOpen, setCreateDirectoryOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  // Hold-to-run shortcuts for this page (see config/shortcuts.json).
  // Search (k), home (h), and navigate-back (Esc) are global; see
  // GlobalShortcuts.
  const holdActions = usePageHoldShortcuts("home", {
    "home.newDirectory": () => setCreateDirectoryOpen(true),
    "home.newNote": () => setCreateNoteOpen(true),
  });

  useCreateModalsFromUrl({
    setCreateNoteOpen,
    setCreateDirectoryOpen,
  });

  // Shared by the Recent notes list and the notes tabs so both sections
  // resolve from a single cached request.
  const { data: recentNotes } = useNotesByScope({ limit: 50 });

  // Rank the recent list by the last view *or* edit, not just
  // `updated_at`, so notes the user only read still surface as recent.
  const recentActivityOrder = useRecentNoteActivityOrder();
  const orderedRecentNotes = React.useMemo(
    () =>
      recentNotes
        ? orderNotesByRecency(recentNotes, recentActivityOrder)
        : recentNotes,
    [recentNotes, recentActivityOrder],
  );

  const layoutColumns = useHomeLayoutStore((state) => state.columns);
  const layoutRows = useHomeLayoutStore((state) => state.rows);
  const layoutWidgets = useHomeLayoutStore((state) => state.widgets);
  const device = useHomeDevice();
  const isMobile = device === "mobile";
  const placedWidgets = React.useMemo(
    () =>
      layoutHomeWidgets(
        { columns: layoutColumns, rows: layoutRows, widgets: layoutWidgets },
        device,
      ),
    [layoutColumns, layoutRows, layoutWidgets, device],
  );
  // Hide trailing empty grid tracks when device-restricted widgets are
  // absent (e.g. quick capture is xl-only), so the remaining widgets fill
  // the available width instead of leaving an unused strip on the right.
  const usedColumns = React.useMemo(() => {
    const maxUsed = placedWidgets.reduce(
      (max, widget) => Math.max(max, widget.col + widget.span - 1),
      1,
    );
    return Math.min(layoutColumns, Math.max(1, maxUsed));
  }, [placedWidgets, layoutColumns]);
  // Likewise trim trailing rows that contain no visible widget.
  const usedRows = React.useMemo(() => {
    const maxUsed = placedWidgets.reduce(
      (max, widget) => Math.max(max, widget.row + widget.rowSpan - 1),
      1,
    );
    return Math.min(layoutRows, Math.max(1, maxUsed));
  }, [placedWidgets, layoutRows]);
  // Mobile stacks widgets in reading order (row, then column) instead of
  // honouring the desktop grid coordinates.
  const renderedWidgets = React.useMemo(
    () =>
      isMobile
        ? [...placedWidgets].sort(
            (a, b) => a.row - b.row || a.col - b.col,
          )
        : placedWidgets,
    [placedWidgets, isMobile],
  );

  const renderWidgetBody = (id: HomeWidgetId) => {
    switch (id) {
      case "quickCapture":
        return <QuickCaptureWidget />;
      case "favourites":
        return (
          <Stack direction="column" spacing={2}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <StarIcon color="primary" fontSize="small" />
              <Typography variant="h5" color="textPrimary">
                Favourite books
              </Typography>
            </Stack>
            <FavouriteDirectories />
          </Stack>
        );
      case "books":
        return (
          <Stack direction="column" spacing={2}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <AutoStoriesIcon color="primary" fontSize="small" />
              <Typography variant="h5" color="textPrimary">
                All books
              </Typography>
            </Stack>
            <AllDirectories />
          </Stack>
        );
      case "notes":
        return (
          <NotesTabs
            notes={orderedRecentNotes}
            lastActivityById={recentActivityOrder}
          />
        );
    }
  };

  useRightPanel(null);
  usePanelSize({ left: "clamp(22rem, 26vw, 32rem)" });
  useLeftPanel(<HomeLeftPanel />);

  return (
    <Box
      sx={{
        width: "100%",
        // Grow with the content instead of clamping to the viewport. A
        // fixed `height: 100%` lets the widget grid overflow past
        // the AppShell's bottom-bar clearance padding, so the last rows
        // end up behind the mobile bottom bar and cannot be scrolled clear.
        minHeight: "100%",
        p: 1,
        // The outlet only supplies a left gutter (`pl: M3`); with no right
        // rail there is nothing to balance it, so add the matching right
        // gutter here rather than on the shared outlet (which would also
        // pad the editor). `M3 + M2` = the outlet's M3 plus this box's own
        // `p: 1` left padding.
        pr: `calc(${M3} + ${M2})`,
        // No nested scroll container: let the AppShell's main content box
        // own the scroll. That keeps the mobile bottom bar's scroll-hide
        // watchdog working on this route (it observes that box), matching
        // the directory and note pages.
        // The app has no global border-box reset, so under the default
        // `content-box` this `width: 100%` + padding would render 16px
        // wider than the scroll container and make the page scroll
        // horizontally. Keep padding inside the width.
        boxSizing: "border-box",
      }}
    >
      <Stack spacing={3}>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: "center", justifyContent: "space-between" }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <HomeGreeting />
          </Box>
          <Button
            size="small"
            variant="outlined"
            startIcon={<TuneIcon fontSize="small" />}
            onClick={() => setCustomizeOpen(true)}
            sx={{ flexShrink: 0 }}
          >
            Customize
          </Button>
        </Stack>

        {renderedWidgets.length > 0 ? (
          <Box
            sx={{
              display: "grid",
              gap: 0,
              gridTemplateColumns: isMobile
                ? "minmax(0, 1fr)"
                : `repeat(${usedColumns}, minmax(0, 1fr))`,
              gridTemplateRows: isMobile
                ? undefined
                : `repeat(${usedRows}, minmax(${HOME_GRID_ROW_HEIGHT}px, auto))`,
              alignItems: "stretch",
            }}
          >
            {renderedWidgets.map((widget) => (
              <Box
                key={widget.id}
                sx={{
                  minWidth: 0,
                  minHeight: 0,
                  overflow: "hidden",
                  boxSizing: "border-box",
                  borderRadius: 2.5,
                  display: "flex",
                  flexDirection: "column",
                  ...(isMobile
                    ? { gridColumn: "1 / -1", gridRow: "auto" }
                    : {
                        gridColumn: `${widget.col} / span ${widget.span}`,
                        gridRow: `${widget.row} / span ${widget.rowSpan}`,
                      }),
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  {renderWidgetBody(widget.id)}
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Typography variant="body2" color="textSecondary">
            All Home widgets are hidden. Use Customize to show some again.
          </Typography>
        )}
      </Stack>

      <CreateActions
        onCreateNote={() => setCreateNoteOpen(true)}
        onCreateDirectory={() => setCreateDirectoryOpen(true)}
        directoryKind="book"
      />
      <CreateNote open={createNoteOpen} onOpenChange={setCreateNoteOpen} />
      <CreateDirectoryModal
        open={createDirectoryOpen}
        onOpenChange={setCreateDirectoryOpen}
        mode="create"
      />
      <Modal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        maxWidth="md"
      >
        <Modal.Header
          icon={<TuneIcon fontSize="small" />}
          title="Customize home"
          subtitle="Widget grid, columns, widths and JSON export/import"
        />
        <Modal.Body>
          <HomeLayoutConfigurator />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="contained" onClick={() => setCustomizeOpen(false)}>
            Done
          </Button>
        </Modal.Footer>
      </Modal>
      <HoldKeyActionBar
        active={holdActions.length > 0}
        capture={false}
        actions={holdActions}
      />
    </Box>
  );
};

export default HomePage;
