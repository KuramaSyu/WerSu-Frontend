// ---------------------------------------------------------------------------
// VersionChoiceModal
// Generic side-by-side version comparison dialog. Callers describe two
// versions (name, optional description/title, timestamp, content) plus a
// short explanation of what the mismatch means and what each choice does.
//
// The modal itself is domain-agnostic, so it can be reused for:
//   - a newer saved note vs. the live/offline collab state,
//   - an offline local edit vs. the server's current cloud state,
//   - any other "pick which version to keep" flow.
//
// The version most likely to be wanted is recommended from the timestamps
// (newer wins) and character amounts (longer wins as a tie-breaker). Its
// action is highlighted as the primary button.
// ---------------------------------------------------------------------------

import { useMemo } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ScheduleIcon from "@mui/icons-material/Schedule";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import { Modal } from "./Modal";
import { M2, M3 } from "../statics";
import {
  formatCharacterCount,
  formatVersionTime,
  recommendVersion,
  type VersionTimestamp,
} from "../utils/versionChoice";

export interface VersionChoiceOption {
  /** Display name for the version, e.g. "Version A" or "Last saved version". */
  name: string;
  /** Optional short explanation of what this version is. */
  description?: string;
  /** Optional note title shown inside the panel. */
  title?: string;
  /** Markdown/plain text content shown when "View content" is expanded. */
  content: string;
  /** When this version was last updated. */
  updatedAt?: VersionTimestamp;
  /** Optional override for the displayed character amount. */
  characterAmount?: string;
  /** Force this option to be the recommended one. */
  recommended?: boolean;
}

export interface VersionChoiceModalProps {
  open: boolean;
  /** Dialog title. Defaults to "Version mismatch". */
  title?: string;
  /** Explanation of what the mismatch means. */
  description?: string;
  /** Optional custom header icon. */
  icon?: React.ReactNode;
  /** Left-hand version. */
  versionA: VersionChoiceOption;
  /** Right-hand version. */
  versionB: VersionChoiceOption;
  /** Optional explanation of what choosing each version does. */
  explanation?: React.ReactNode;
  /** Action label for choosing version A. Defaults to "Use {versionA.name}". */
  chooseALabel?: string;
  /** Action label for choosing version B. Defaults to "Use {versionB.name}". */
  chooseBLabel?: string;
  /** Label for the optional cancel action. */
  cancelLabel?: string;
  /** Label for the content preview accordion summary. */
  viewContentLabel?: string;
  /** True while a choice is being applied. */
  resolving?: boolean;
  /** Show the header close button. Defaults to false. */
  showCloseButton?: boolean;
  maxWidth?: "xs" | "sm" | "md" | "lg" | "xl";
  onChooseA: () => void | Promise<void>;
  onChooseB: () => void | Promise<void>;
  /** Optional cancel handler; also used for the header close button. */
  onCancel?: () => void;
}

const VersionPanel: React.FC<{
  option: VersionChoiceOption;
  recommended: boolean;
  color: "primary" | "secondary";
  viewContentLabel: string;
}> = ({ option, recommended, color, viewContentLabel }) => {
  const characterAmount =
    option.characterAmount ?? formatCharacterCount(option.content);

  return (
    <Box
      sx={{
        border: "1px solid",
        borderColor: recommended ? `${color}.main` : "divider",
        borderRadius: M2,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        flex: 1,
      }}
    >
      <Box
        sx={{
          px: M2,
          py: 1.5,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: "center", flexWrap: "wrap" }}
        >
          <Typography variant="subtitle1" sx={{ color: `${color}.main` }}>
            {option.name}
          </Typography>
          {recommended && (
            <Chip
              size="small"
              label="Recommended"
              color={color}
              variant="outlined"
            />
          )}
        </Stack>
        {option.description && (
          <Typography variant="caption" color="text.secondary">
            {option.description}
          </Typography>
        )}
      </Box>

      <Stack spacing={1} sx={{ p: M2, flex: 1, minHeight: 0 }}>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
          <Chip
            size="small"
            variant="outlined"
            icon={<ScheduleIcon />}
            label={formatVersionTime(option.updatedAt)}
          />
          <Chip
            size="small"
            variant="outlined"
            icon={<TextFieldsIcon />}
            label={characterAmount}
          />
        </Stack>

        {option.title && (
          <Typography variant="body2" noWrap>
            {option.title || "(untitled)"}
          </Typography>
        )}

        <Accordion
          disableGutters
          elevation={0}
          sx={{
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1,
            "&:before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls={`${option.name}-content`}
            sx={{
              minHeight: 0,
              px: M2,
              py: 0.5,
              color: `${color}.main`,
              "& .MuiAccordionSummary-content": { my: 0.5 },
            }}
          >
            <Typography variant="body2">{viewContentLabel}</Typography>
          </AccordionSummary>
          <AccordionDetails
            sx={{
              borderTop: "1px solid",
              borderColor: "divider",
              px: M2,
              py: 1,
            }}
          >
            <Box
              sx={{
                maxHeight: 280,
                overflow: "auto",
                fontFamily: "monospace",
                whiteSpace: "pre-wrap",
                fontSize: "0.8rem",
              }}
            >
              {option.content ? (
                option.content
              ) : (
                <Typography variant="body2" color="text.secondary">
                  (empty)
                </Typography>
              )}
            </Box>
          </AccordionDetails>
        </Accordion>
      </Stack>
    </Box>
  );
};

export const VersionChoiceModal: React.FC<VersionChoiceModalProps> = ({
  open,
  title = "Version mismatch",
  description,
  icon,
  versionA,
  versionB,
  explanation,
  chooseALabel,
  chooseBLabel,
  cancelLabel,
  viewContentLabel = "View Content",
  resolving = false,
  showCloseButton = false,
  maxWidth = "md",
  onChooseA,
  onChooseB,
  onCancel,
}) => {
  const recommended = useMemo(() => {
    if (versionA.recommended && !versionB.recommended) return "a";
    if (versionB.recommended && !versionA.recommended) return "b";
    return recommendVersion(
      { updatedAt: versionA.updatedAt, content: versionA.content },
      { updatedAt: versionB.updatedAt, content: versionB.content },
    );
  }, [versionA, versionB]);

  const aRecommended = recommended === "a";
  const bRecommended = recommended === "b";
  const handleClose = resolving ? () => undefined : onCancel;

  return (
    <Modal
      open={open}
      onClose={handleClose ?? (() => undefined)}
      maxWidth={maxWidth}
    >
      <Modal.Header
        icon={icon ?? <CompareArrowsIcon />}
        title={title}
        subtitle={description}
        showCloseButton={showCloseButton && Boolean(onCancel)}
        onClose={handleClose}
      />
      <Modal.Body minHeight="28vh">
        <Stack spacing={M3}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={M2}
            sx={{ alignItems: "stretch" }}
          >
            <VersionPanel
              option={versionA}
              recommended={aRecommended}
              color="secondary"
              viewContentLabel={viewContentLabel}
            />
            <VersionPanel
              option={versionB}
              recommended={bRecommended}
              color="primary"
              viewContentLabel={viewContentLabel}
            />
          </Stack>

          {explanation && (
            <Typography variant="caption" color="text.secondary">
              {explanation}
            </Typography>
          )}

          {resolving && (
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography variant="body2" color="text.secondary">
                Applying…
              </Typography>
            </Stack>
          )}
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ width: "100%", justifyContent: "flex-end" }}
        >
          {onCancel && cancelLabel && (
            <Button onClick={onCancel} disabled={resolving}>
              {cancelLabel}
            </Button>
          )}
          <Button
            onClick={onChooseA}
            disabled={resolving}
            color={aRecommended ? "primary" : "secondary"}
            variant="contained"
          >
            {chooseALabel ?? `Use ${versionA.name}`}
          </Button>
          <Button
            onClick={onChooseB}
            disabled={resolving}
            color={bRecommended ? "primary" : "secondary"}
            variant="contained"
          >
            {chooseBLabel ?? `Use ${versionB.name}`}
          </Button>
        </Stack>
      </Modal.Footer>
    </Modal>
  );
};

export default VersionChoiceModal;
