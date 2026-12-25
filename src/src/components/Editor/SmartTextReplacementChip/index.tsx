// ---------------------------------------------------------------------------
// SmartTextReplacementChip
// Floating chip above the most recent smart-text correction. Shows the
// the original ASCII sequence and an undo arrow as one button,
// and a "Disable 30s" button that suspends completions in this editor.
// Chips disappear after eight seconds; Backspace undoes the correction and
// dismisses the chip immediately.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { Button, Divider, Grow, Paper, Tooltip, useTheme } from "@mui/material";
import UndoIcon from "@mui/icons-material/Undo";
import { BubbleMenuSurface } from "../BubbleMenus/BubbleMenuSurface";
import {
  disableSmartTextReplacement,
  dismissSmartTextCorrection,
  getSmartTextReplacementState,
  undoSmartTextCorrection,
  type SmartTextCorrection,
} from "../SmartTextReplacement";
import { CountdownOutline } from "./CountdownOutline";
import { useChipAnchorRect } from "./hooks/useChipAnchorRect";
import { useChipSize } from "./hooks/useChipSize";

export interface SmartTextReplacementChipProps {
  editor: Editor;
  enabled?: boolean;
}

export const SmartTextReplacementChip = ({
  editor,
  enabled = true,
}: SmartTextReplacementChipProps) => {
  const theme = useTheme();
  const correction = useEditorState({
    editor,
    selector: (ctx) => getSmartTextReplacementState(ctx.editor.state).correction,
  });

  // Chips live for eight seconds. The deadline is stored on the correction
  // so remapping (typing after it) does not restart the countdown.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!correction) return;
    const remaining = correction.expiresAt - Date.now();
    if (remaining <= 0) {
      dismissSmartTextCorrection(editor.view);
      return;
    }
    const timer = window.setTimeout(() => {
      setNow(Date.now());
      dismissSmartTextCorrection(editor.view);
    }, remaining + 20);
    return () => window.clearTimeout(timer);
  }, [editor, correction]);

  const visible = enabled && correction !== null && now < correction.expiresAt;

  // Keep the last correction around for the exit transition: `correction`
  // is cleared immediately by undo/Backspace/timeout, but the chip still
  // needs its label and buttons while it animates out. Latching state on a
  // prop change during render avoids an extra effect-driven render.
  const [shownCorrection, setShownCorrection] =
    useState<SmartTextCorrection | null>(null);
  const [countdown, setCountdown] = useState<{
    expiresAt: number;
    durationMs: number;
  } | null>(null);
  if (correction && correction !== shownCorrection) {
    setShownCorrection(correction);
    // Freeze the remaining lifetime at the moment the chip appears so
    // re-renders cannot restart or retime the outline animation.
    setCountdown({
      expiresAt: correction.expiresAt,
      durationMs: Math.max(0, correction.expiresAt - Date.now()),
    });
  }

  const chipRef = useRef<HTMLDivElement | null>(null);
  const chipSize = useChipSize(chipRef, shownCorrection);

  const anchor = useChipAnchorRect(editor, correction, visible);

  return (
    <BubbleMenuSurface
      open={visible}
      anchor={anchor}
      placement="top"
      offset={8}
    >
      {shownCorrection ? (
        <Grow
          in={visible}
          appear
          timeout={{
            enter: theme.transitions.duration.enteringScreen,
            exit: theme.transitions.duration.leavingScreen,
          }}
          style={{ transformOrigin: "bottom center" }}
        >
          <Paper
            ref={chipRef}
            data-smart-text-replacement-chip=""
            elevation={4}
            sx={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: theme.spacing(0.25),
              px: theme.spacing(0.75),
              py: theme.spacing(0.25),
              borderRadius: 999,
              backgroundColor: theme.palette.background.paper,
              whiteSpace: "nowrap",
            }}
          >
            {chipSize.width > 0 && chipSize.height > 0 && countdown ? (
              <CountdownOutline
                width={chipSize.width}
                height={chipSize.height}
                expiresAt={countdown.expiresAt}
                durationMs={countdown.durationMs}
              />
            ) : null}
            <Tooltip arrow placement="top" title="Undo this correction">
              <Button
                size="small"
                aria-label="Undo this correction"
                onClick={() => undoSmartTextCorrection(editor.view)}
                startIcon={<UndoIcon fontSize="small" />}
                sx={{
                  borderRadius: 999,
                  px: theme.spacing(0.75),
                  py: theme.spacing(0.25),
                  minWidth: 0,
                  color: theme.palette.text.primary,
                  backgroundColor: theme.palette.action.hover,
                  fontFamily: "monospace",
                  fontSize: theme.typography.caption.fontSize,
                  lineHeight: 1.4,
                  textTransform: "none",
                }}
              >
                {shownCorrection.pattern}
              </Button>
            </Tooltip>
            <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />
            <Button
              size="small"
              aria-label="Disable completions for 30 seconds"
              onClick={() => disableSmartTextReplacement(editor.view)}
              sx={{
                borderRadius: 999,
                px: theme.spacing(1),
                py: theme.spacing(0.25),
                fontSize: theme.typography.caption.fontSize,
                textTransform: "none",
              }}
            >
              Disable 30s
            </Button>
          </Paper>
        </Grow>
      ) : null}
    </BubbleMenuSurface>
  );
};
