import {
  Chip,
  IconButton,
  List,
  ListItem,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import { RailSection } from "../../../components/Panels/RailSection";
import { TitleValuePill } from "../../../components/TitleValuePill";
import { useNoteStatsStore } from "../../../zustand/noteStatsStore";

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
        <Stack spacing={1.5}>
          <Typography variant="body2" color="textSecondary">
            {lastEditedLabel}
          </Typography>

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
                gap: 0.5,
                alignItems: "center",
              }}
            >
              {parentDirectories.map((parent) => (
                <ListItem key={parent.id} disablePadding sx={{ width: "auto" }}>
                  <Chip
                    label={parent.label}
                    icon={<MenuBookOutlinedIcon />}
                    variant="outlined"
                    onClick={() => onNavigateToDirectory(parent.id)}
                    onDelete={
                      canRemoveParent
                        ? () => onRemoveParent(parent.id)
                        : undefined
                    }
                  />
                </ListItem>
              ))}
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
            {tags.length === 0 && (
              <Typography variant="body2" color="textSecondary">
                No tags
              </Typography>
            )}
            <List
              dense
              disablePadding
              sx={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 0.5,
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
                      }}
                    >
                      <AddIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </ListItem>
            </List>
          </Stack>

          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
            <TitleValuePill
              title="Words"
              value={String(stats.words)}
              color="neutral"
            />
            <TitleValuePill
              title="Letters"
              value={String(stats.letters)}
              color="neutral"
            />
            <TitleValuePill
              title="Rows"
              value={String(stats.rows)}
              color="neutral"
            />
          </Stack>
        </Stack>
      )}
    </RailSection>
  );
};
