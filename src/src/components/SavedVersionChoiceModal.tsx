// ---------------------------------------------------------------------------
// SavedVersionChoiceModal
// Shown when edit mode is opened while a newer saved version exists on the
// server than the live / offline / draft variant currently loaded locally.
//
// The user explicitly chooses which base to edit from. The line diff is
// collapsed by default because the timestamps are usually enough to make
// the decision, and long documents should not bury the actions.
// ---------------------------------------------------------------------------

import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Collapse,
  Stack,
  Typography,
} from "@mui/material";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import { Modal } from "./Modal";
import { M2, M3 } from "../statics";
import { buildLineDiff } from "../hooks/collabReconcile";
import {
  formatCharacterAmount,
  formatSavedVersionTime,
  type SavedVersionPromptData,
} from "../utils/savedVersionChoice";

export interface SavedVersionChoiceModalProps {
  open: boolean;
  prompt: SavedVersionPromptData | null;
  /** Title of the newest saved note. */
  savedTitle: string;
  /** Title currently held by the live / offline editor. */
  localTitle: string;
  onUseSaved: () => void;
  onUseLocal: () => void;
}

export const SavedVersionChoiceModal: React.FC<
  SavedVersionChoiceModalProps
> = ({ open, prompt, savedTitle, localTitle, onUseSaved, onUseLocal }) => {
  // Track which prompt the diff was expanded for. A new prompt therefore
  // starts collapsed without an effect that closes the previous one.
  const [diffOpenFor, setDiffOpenFor] =
    useState<SavedVersionPromptData | null>(null);
  const diffOpen = prompt !== null && diffOpenFor === prompt;

  const diff = useMemo(
    () =>
      prompt
        ? buildLineDiff(prompt.savedMarkdown, prompt.localMarkdown)
        : [],
    [prompt],
  );
  const changedLines = diff.filter((line) => line.kind !== "unchanged").length;

  return (
    <Modal open={open} onClose={onUseLocal} maxWidth="md">
      <Modal.Header
        icon={<CompareArrowsIcon />}
        title="Newer saved version available"
        subtitle="This note was saved on the server after your live / offline version was last edited. Choose which version to edit."
        showCloseButton={false}
      />
      <Modal.Body minHeight="24vh">
        <Stack spacing={M3}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{
              alignItems: { xs: "stretch", sm: "center" },
              flexWrap: "wrap",
            }}
          >
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: "center", flexWrap: "wrap" }}
            >
              <Chip
                color="secondary"
                variant="outlined"
                label={`Last saved version: ${formatSavedVersionTime(prompt?.savedAt)}`}
                sx={{ justifyContent: "flex-start" }}
              />
              <Chip
                variant="outlined"
                label={formatCharacterAmount(prompt?.savedMarkdown ?? "")}
              />
            </Stack>
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: "center", flexWrap: "wrap" }}
            >
              <Chip
                color="primary"
                variant="outlined"
                label={`Current live / offline version: ${formatSavedVersionTime(prompt?.localAt)}`}
                sx={{ justifyContent: "flex-start" }}
              />
              <Chip
                variant="outlined"
                label={formatCharacterAmount(prompt?.localMarkdown ?? "")}
              />
            </Stack>
          </Stack>

          <Box
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: M2,
              px: M2,
              py: 1,
            }}
          >
            <Stack spacing={0.5}>
              <Typography variant="caption" color="text.secondary">
                Last saved version
              </Typography>
              <Typography variant="body2" noWrap>
                {savedTitle || "(untitled)"}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mt: 1 }}
              >
                Current live / offline version
              </Typography>
              <Typography variant="body2" noWrap>
                {localTitle || "(untitled)"}
              </Typography>
            </Stack>
          </Box>

          <Box sx={{ display: "flex", justifyContent: "flex-start" }}>
            <Button
              size="small"
              onClick={() => setDiffOpenFor(diffOpen ? null : prompt)}
              aria-expanded={diffOpen}
              sx={{ textTransform: "none" }}
            >
              {diffOpen
                ? "Hide changes"
                : `Show changes${changedLines > 0 ? ` (${changedLines})` : ""}`}
            </Button>
          </Box>

          <Collapse in={diffOpen} timeout="auto" unmountOnExit>
            <Box
              sx={{
                border: "1px solid",
                borderColor: "divider",
                borderRadius: M2,
                p: M2,
                maxHeight: 320,
                overflow: "auto",
                fontFamily: "monospace",
                whiteSpace: "pre-wrap",
                fontSize: "0.8rem",
              }}
            >
              {diff.length === 0 || changedLines === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No line-level differences.
                </Typography>
              ) : (
                diff.map((line, index) => (
                  <Box
                    key={`${line.kind}-${index}`}
                    sx={{
                      color:
                        line.kind === "added"
                          ? "success.main"
                          : line.kind === "removed"
                            ? "error.main"
                            : "text.secondary",
                    }}
                  >
                    {line.kind === "added"
                      ? "+ "
                      : line.kind === "removed"
                        ? "- "
                        : "  "}
                    {line.text}
                  </Box>
                ))
              )}
            </Box>
          </Collapse>

          <Typography variant="caption" color="text.secondary">
            <strong>Edit last saved version</strong> replaces the current live /
            offline variant with the newest saved content.{" "}
            <strong>Keep current live/offline version</strong> continues with
            the version already loaded here.
          </Typography>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ width: "100%", justifyContent: "flex-end" }}
        >
          <Button onClick={onUseLocal} variant="outlined">
            Keep current live/offline version
          </Button>
          <Button onClick={onUseSaved} variant="contained" color="primary">
            Edit last saved version
          </Button>
        </Stack>
      </Modal.Footer>
    </Modal>
  );
};
