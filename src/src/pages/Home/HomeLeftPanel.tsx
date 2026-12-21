import { useEffect, useState } from "react";
import HistoryIcon from "@mui/icons-material/History";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import ScheduleIcon from "@mui/icons-material/Schedule";
import FilterListIcon from "@mui/icons-material/FilterList";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { UpperPanel } from "../../components/Panels/UpperPanel";
import { Section, SectionQuickAction } from "../../components/Panels/Section";
import { SectionDetailDrawer } from "../../components/Panels/SectionDetailDrawer";
import {
  FrequentlyUsedPanel,
  LastUsedPanel,
} from "../../components/FrequentlyUsed/Main";
import {
  FrequentlyUsedFilterChips,
  FrequentlyUsedFilterDialog,
  LastUsedFilterChips,
  LastUsedFilterDialog,
  hasActiveFrequentlyUsedFilters,
  hasActiveLastUsedFilters,
  type FrequentlyUsedFilterValue,
  type LastUsedFilterValue,
} from "../../components/FrequentlyUsed/RailFilters";
import { RecentActivityPanel } from "../../components/RecentActivity/Main";
import {
  MAX_RAIL_LIMIT,
  uniquePerDayForCounting,
  usePersonalizationSettings,
} from "../../zustand/usePersonalizationSettings";

/**
 * Left rail for the Home page: last used and frequently used.
 *
 * Recent activity is disabled in this rail because it is shown on the
 * Home screen (NotesTabs) instead; keeping it here would duplicate the
 * list. The section is still wired up below behind a flag so it can be
 * re-enabled without re-implementing it.
 *
 * The history blocks read their window / algorithm / row count from
 * the Personalize settings, so the user can tune how the rail is built
 * without touching the Home page itself. Each section exposes a quick
 * filter button that opens a modal with the same chip-based filters as
 * the Home notes tab, plus a chevron action that opens the section in a
 * large right-side SwipeableDrawer with local filter state (so the big
 * panel never overwrites the user's rail settings) and note previews.
 */
const ENABLE_FREQUENTLY_USED_SECTION = true;
const ENABLE_RECENT_ACTIVITY_SECTION = false;

/** The large drawer shows up to 25 notes by default. */
const LARGE_PANEL_DEFAULT_LIMIT = MAX_RAIL_LIMIT;

type SectionKey = "lastUsed" | "frequentlyUsed";

interface LargePanelProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Large "Last used" drawer. Its filters live in local state initialized
 * from the persisted settings on open, except the row count which starts
 * at 25. Nothing here writes back to the personalization store.
 */
const LastUsedLargeDrawer: React.FC<LargePanelProps> = ({ open, onClose }) => {
  const storeDays = usePersonalizationSettings((state) => state.lastUsedDays);
  const [filters, setFilters] = useState<LastUsedFilterValue>({
    days: storeDays,
    limit: LARGE_PANEL_DEFAULT_LIMIT,
  });

  useEffect(() => {
    if (open) {
      setFilters({ days: storeDays, limit: LARGE_PANEL_DEFAULT_LIMIT });
    }
  }, [open, storeDays]);

  return (
    <SectionDetailDrawer
      open={open}
      onClose={onClose}
      title="Last used"
      icon={<HistoryIcon />}
      filters={<LastUsedFilterChips value={filters} onChange={setFilters} panel />}
    >
      <LastUsedPanel
        title={null}
        limit={filters.limit}
        days={filters.days}
        showDescription
        titleColor="text.primary"
      />
    </SectionDetailDrawer>
  );
};

/**
 * Large "Frequently used" drawer. Mirrors `LastUsedLargeDrawer`: local
 * filter state only, 25 notes by default, note previews shown.
 */
const FrequentlyUsedLargeDrawer: React.FC<LargePanelProps> = ({
  open,
  onClose,
}) => {
  const storeDays = usePersonalizationSettings(
    (state) => state.frequentlyUsedDays,
  );
  const storeAlgorithm = usePersonalizationSettings(
    (state) => state.frequentlyUsedAlgorithm,
  );
  const storeCounting = usePersonalizationSettings(
    (state) => state.frequentlyUsedCounting,
  );
  const [filters, setFilters] = useState<FrequentlyUsedFilterValue>({
    days: storeDays,
    algorithm: storeAlgorithm,
    counting: storeCounting,
    limit: LARGE_PANEL_DEFAULT_LIMIT,
  });

  useEffect(() => {
    if (open) {
      setFilters({
        days: storeDays,
        algorithm: storeAlgorithm,
        counting: storeCounting,
        limit: LARGE_PANEL_DEFAULT_LIMIT,
      });
    }
  }, [open, storeDays, storeAlgorithm, storeCounting]);

  return (
    <SectionDetailDrawer
      open={open}
      onClose={onClose}
      title="Frequently used"
      icon={<LocalFireDepartmentIcon />}
      filters={
        <FrequentlyUsedFilterChips value={filters} onChange={setFilters} panel />
      }
    >
      <FrequentlyUsedPanel
        title={null}
        limit={filters.limit}
        algorithm={filters.algorithm}
        uniquePerDay={uniquePerDayForCounting(filters.counting)}
        days={filters.days ?? undefined}
        showDescription
        titleColor="text.primary"
      />
    </SectionDetailDrawer>
  );
};

export const HomeLeftPanel: React.FC = () => {
  const frequentlyUsedDays = usePersonalizationSettings(
    (state) => state.frequentlyUsedDays,
  );
  const frequentlyUsedAlgorithm = usePersonalizationSettings(
    (state) => state.frequentlyUsedAlgorithm,
  );
  const frequentlyUsedCounting = usePersonalizationSettings(
    (state) => state.frequentlyUsedCounting,
  );
  const frequentlyUsedRailLimit = usePersonalizationSettings(
    (state) => state.frequentlyUsedRailLimit,
  );
  const lastUsedDays = usePersonalizationSettings(
    (state) => state.lastUsedDays,
  );
  const lastUsedRailLimit = usePersonalizationSettings(
    (state) => state.lastUsedRailLimit,
  );
  const lastUsedFiltersActive = usePersonalizationSettings(
    hasActiveLastUsedFilters,
  );
  const frequentlyUsedFiltersActive = usePersonalizationSettings(
    hasActiveFrequentlyUsedFilters,
  );

  const [filterDialog, setFilterDialog] = useState<SectionKey | null>(null);
  const [expandedSection, setExpandedSection] = useState<SectionKey | null>(
    null,
  );

  const openLargePanel = (section: SectionKey) => () => {
    setExpandedSection(section);
  };

  const closeLargePanel = () => setExpandedSection(null);

  return (
    <>
      <UpperPanel spacing={2.5}>
        <Section title="Last used" icon={<HistoryIcon />}>
          <SectionQuickAction
            label="Filter last used"
            icon={<FilterListIcon fontSize="small" />}
            active={lastUsedFiltersActive || filterDialog === "lastUsed"}
            onClick={() => setFilterDialog("lastUsed")}
          />
          <SectionQuickAction
            label="Open last used in large panel"
            icon={<ChevronRightIcon fontSize="small" />}
            onClick={openLargePanel("lastUsed")}
          />
          <LastUsedPanel
            title={null}
            limit={lastUsedRailLimit}
            days={lastUsedDays}
          />
        </Section>

        {ENABLE_FREQUENTLY_USED_SECTION && (
          <Section title="Frequently used" icon={<LocalFireDepartmentIcon />}>
            <SectionQuickAction
              label="Filter frequently used"
              icon={<FilterListIcon fontSize="small" />}
              active={
                frequentlyUsedFiltersActive ||
                filterDialog === "frequentlyUsed"
              }
              onClick={() => setFilterDialog("frequentlyUsed")}
            />
            <SectionQuickAction
              label="Open frequently used in large panel"
              icon={<ChevronRightIcon fontSize="small" />}
              onClick={openLargePanel("frequentlyUsed")}
            />
            <FrequentlyUsedPanel
              title={null}
              limit={frequentlyUsedRailLimit}
              algorithm={frequentlyUsedAlgorithm}
              uniquePerDay={uniquePerDayForCounting(frequentlyUsedCounting)}
              days={frequentlyUsedDays ?? undefined}
              dividers={false}
            />
          </Section>
        )}

        {ENABLE_RECENT_ACTIVITY_SECTION && (
          <Section title="Recent activity" icon={<ScheduleIcon />}>
            <RecentActivityPanel
              title={null}
              target={{ type: "root" }}
              allUsers
              dividers={false}
            />
          </Section>
        )}
      </UpperPanel>

      <LastUsedFilterDialog
        open={filterDialog === "lastUsed"}
        onClose={() => setFilterDialog(null)}
      />
      <FrequentlyUsedFilterDialog
        open={filterDialog === "frequentlyUsed"}
        onClose={() => setFilterDialog(null)}
      />

      <LastUsedLargeDrawer
        open={expandedSection === "lastUsed"}
        onClose={closeLargePanel}
      />
      <FrequentlyUsedLargeDrawer
        open={expandedSection === "frequentlyUsed"}
        onClose={closeLargePanel}
      />
    </>
  );
};
