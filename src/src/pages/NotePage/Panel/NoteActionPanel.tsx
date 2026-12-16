import {
  Button,
  Chip,
  IconButton,
  List,
  ListItem,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { formatDistanceToNow } from "date-fns";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import { RailSection } from "../../../components/Panels/RailSection";
import { TitleValuePill } from "../../../components/TitleValuePill";
import { useNoteStatsStore } from "../../../zustand/noteStatsStore";


/** Threshold above which nested directory paths are abbreviated. */
const MAX_DIRECTORY_CHIP_LENGTH = 32;

/**
 * Shortens long nested directory paths by reducing every ancestor segment
 * to its first letter while keeping the final directory name intact.
 * e.g. "Anatomy / Beta / Final chapter" -> "A / B / Final chapter".
 */
const formatDirectoryChipLabel = (label: string): string => {
  if (label.length <= MAX_DIRECTORY_CHIP_LENGTH) {
    return label;
  }

  const segments = label.split(" / ");
  if (segments.length < 2) {
    return label;
  }

  return segments
    .map((segment, index) =>
      index === segments.length - 1
        ? segment
        : segment.trim().charAt(0).toUpperCase(),
    )
    .join(" / ");
};

export interface ParentDirectoryPath {
  id: string;
  label: string;
}

export interface NoteTagPath {
  id: string;
  label: string;
}

export interface PermissionSection {
  label: string;
  users: string[];
}

interface NoteActionPanelProps {
  isLoading: boolean;
  lastEditedLabel: string;
  lastEditedAt?: string;
  parentDirectories: ParentDirectoryPath[];
  permissionSections: PermissionSection[];
  onNavigateToDirectory: (id: string) => void;
  onChangeParentClick: () => void;
  canChangeParent: boolean;
  onRemoveParent: (id: string) => void;
  canRemoveParent: boolean;
  tags: NoteTagPath[];
  onNavigateToTag: (id: string) => void;
  onChangeTagsClick: () => void;
  canChangeTags: boolean;
  onRemoveTag: (id: string) => void;
  canRemoveTag: boolean;
}

/**
 * Metadata block for the note side panel: last-edited timestamp, parent
 * directory chips (with remove + add), live word / letter / row
 * counts, and (commented out) permission sections. Renders nothing
 * visually meaningful while `isLoading` is true.
 */
export const NoteActionPanel: React.FC<NoteActionPanelProps> = ({
  isLoading,
  lastEditedLabel,
  lastEditedAt,
  parentDirectories,
  onNavigateToDirectory,
  onChangeParentClick,
  canChangeParent,
  onRemoveParent,
  canRemoveParent,
  tags,
  onNavigateToTag,
  onChangeTagsClick,
  canChangeTags,
  onRemoveTag,
  canRemoveTag,
}) => {
  // Pushed by `NoteStatsBridge` from the live editor; stays 0/0/0
  // until the editor mounts and the first transaction fires.
  const stats = useNoteStatsStore((s) => s.stats);

  const relativeEditedLabel = (() => {
    if (!lastEditedAt) {
      return lastEditedLabel;
    }
    const date = new Date(lastEditedAt);
    if (Number.isNaN(date.getTime())) {
      return lastEditedLabel;
    }
    return formatDistanceToNow(date, { addSuffix: true });
  })();

  return (
    <RailSection
      title="Metadata"
      icon={<InfoOutlinedIcon />}
      collapsible
      defaultExpanded
    >
      {isLoading ? (
        <Typography variant="body2" color="textSecondary">
          Loading metadata...
        </Typography>
      ) : (
        <Stack spacing={2.5}>
          <Stack spacing={0.5}>
            {parentDirectories.length === 0 && (
              <Typography variant="body2" color="textSecondary">
                Root
              </Typography>
            )}
            <List
              dense
              disablePadding
              sx={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 1,
                alignItems: "center",
              }}
            >
              {parentDirectories.map((parent) => {
                const chipLabel = formatDirectoryChipLabel(parent.label);
                const chip = (
                  <Chip
                    label={chipLabel}
                    icon={<MenuBookOutlinedIcon sx={{ color: "text.primary" }} />}
                    variant="outlined"
                    onClick={() => onNavigateToDirectory(parent.id)}
                    onDelete={
                      canRemoveParent
                        ? () => onRemoveParent(parent.id)
                        : undefined
                    }
                  />
                );
                return (
                  <ListItem
                    key={parent.id}
                    disablePadding
                    sx={{ width: "auto" }}
                  >
                    {chipLabel !== parent.label ? (
                      <Tooltip title={parent.label}>{chip}</Tooltip>
                    ) : (
                      chip
                    )}
                  </ListItem>
                );
              })}
              <ListItem disablePadding sx={{ width: "auto" }}>
                <Tooltip title="Add parent book or chapter">
                  <span>
                    <IconButton
                      size="small"
                      onClick={onChangeParentClick}
                      disabled={!canChangeParent}
                      aria-label="add parent book or chapter"
                      sx={{
                        border: 1,
                        borderColor: "divider",
                        borderRadius: 1,
                        color: "text.primary",
                      }}
                    >
                      <AddIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </ListItem>
            </List>
          </Stack>

          <Stack spacing={0.5}>
            {tags.length === 0 ? (
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddIcon />}
                endIcon={<LocalOfferOutlinedIcon />}
                onClick={onChangeTagsClick}
                disabled={!canChangeTags}
                sx={{
                  alignSelf: "flex-start",
                  borderRadius: 1,
                  borderColor: "divider",
                  color: "text.primary",
                  "&:hover": {
                    borderColor: "divider",
                    backgroundColor: "action.hover",
                  },
                }}
              >
                Add first tag
              </Button>
            ) : (
              <List
                dense
                disablePadding
                sx={{
                  display: "flex",
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 1,
                  alignItems: "center",
                }}
              >
                {tags.map((tag) => (
                  <ListItem key={tag.id} disablePadding sx={{ width: "auto" }}>
                    <Chip
                      label={tag.label}
                      icon={<LocalOfferOutlinedIcon />}
                      variant="outlined"
                      onClick={() => onNavigateToTag(tag.id)}
                      onDelete={
                        canRemoveTag ? () => onRemoveTag(tag.id) : undefined
                      }
                    />
                  </ListItem>
                ))}
                <ListItem disablePadding sx={{ width: "auto" }}>
                  <Tooltip title="Add tag">
                    <span>
                      <IconButton
                        size="small"
                        onClick={onChangeTagsClick}
                        disabled={!canChangeTags}
                        aria-label="add tag"
                        sx={{
                          border: 1,
                          borderColor: "divider",
                          borderRadius: 1,
                          color: "text.primary",
                        }}
                      >
                        <AddIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </ListItem>
              </List>
            )}
          </Stack>

          <Stack
            direction="row"
            sx={{ flexWrap: "wrap", gap: 1 }}
          >
            <Tooltip title="Number of words in this note">
              <span>
                <TitleValuePill
                  title="Words"
                  value={String(stats.words)}
                  color="neutral"
                />
              </span>
            </Tooltip>
            <Tooltip title="Number of letters in this note">
              <span>
                <TitleValuePill
                  title="Letters"
                  value={String(stats.letters)}
                  color="neutral"
                />
              </span>
            </Tooltip>
            <Tooltip title="Number of rows in this note">
              <span>
                <TitleValuePill
                  title="Rows"
                  value={String(stats.rows)}
                  color="neutral"
                />
              </span>
            </Tooltip>
            <Tooltip title="Number of sentences in this note">
              <span>
                <TitleValuePill
                  title="Sentences"
                  value={String(stats.sentences)}
                  color="neutral"
                />
              </span>
            </Tooltip>
            <Tooltip title={lastEditedLabel}>
              <span>
                <TitleValuePill
                  title="Edited"
                  value={relativeEditedLabel}
                  color="neutral"
                />
              </span>
            </Tooltip>
          </Stack>
        </Stack>
      )}
    </RailSection>
  );
};
