// ---------------------------------------------------------------------------
// SmartTextReplacementChip
// Floating chip above the most recent smart-text correction. Shows the
// the original ASCII sequence and an undo arrow as one button,
// and a "Disable 30s" button that suspends completions in this editor.
// Chips disappear after eight seconds; Backspace undoes the correction and
// dismisses the chip immediately.
// ---------------------------------------------------------------------------

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { Editor } from "@tiptap/core";
import { posToDOMRect } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import type { VirtualElement } from "@floating-ui/react";
import { Box, Button, Divider, Grow, keyframes, Paper, Tooltip, useTheme } from "@mui/material";
import UndoIcon from "@mui/icons-material/Undo";
import { BubbleMenuSurface } from "./BubbleMenus/BubbleMenuSurface";
import {
  disableSmartTextReplacement,
  dismissSmartTextCorrection,
  getSmartTextReplacementState,
  undoSmartTextCorrection,
  type SmartTextCorrection,
} from "./SmartTextReplacement";

export interface SmartTextReplacementChipProps {
  editor: Editor;
  enabled?: boolean;
}

/**
 * Drains the pill outline over the chip's remaining lifetime, so the
 * stroke doubles as a linear countdown until the chip disappears.
 * `pathLength={1}` lets the dash offset work without measuring the
 * rounded perimeter.
 */
const countdownAnimation = keyframes`
  from { stroke-dashoffset: 0; }
  to   { stroke-dashoffset: -1; }
`;

function correctionRect(
  editor: Editor,
  correction: SmartTextCorrection,
): DOMRect | null {
  if (correction.kind === "divider") {
    const node = editor.view.nodeDOM(correction.from) as HTMLElement | null;
    if (node) return node.getBoundingClientRect();
  }
  return posToDOMRect(editor.view, correction.from, correction.to);
}

function toVirtualElement(rect: DOMRect | null): VirtualElement | null {
  if (!rect) return null;
  return {
    getBoundingClientRect: () => rect,
    getClientRects: () => [rect],
  };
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

  // The chip width depends on its content, so measure it to keep the SVG
  // outline's rounded corners and path length exact as it resizes.
  const chipRef = useRef<HTMLDivElement | null>(null);
  const [chipSize, setChipSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = chipRef.current;
    if (!el) return;
    const update = () => {
      // offsetWidth/Height ignore the Grow transform, so the outline is
      // measured at its final size instead of mid-scale-in.
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      setChipSize((prev) =>
        prev.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [shownCorrection]);

  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!visible || !correction) return;

    const update = () => {
      if (editor.isDestroyed) return;
      try {
        setRect(correctionRect(editor, correction));
      } catch {
        setRect(null);
      }
    };

    update();
    editor.on("transaction", update);
    editor.on("selectionUpdate", update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      editor.off("transaction", update);
      editor.off("selectionUpdate", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [editor, visible, correction]);

  const anchor = useMemo(
    () => toVirtualElement(visible ? rect : null),
    [visible, rect],
  );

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
              <Box
                component="svg"
                aria-hidden
                data-testid="smart-text-replacement-countdown"
                width={chipSize.width}
                height={chipSize.height}
                viewBox={`0 0 ${chipSize.width} ${chipSize.height}`}
                sx={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  zIndex: 1,
                  pointerEvents: "none",
                  overflow: "visible",
                }}
              >
                <Box
                  component="rect"
                  key={countdown.expiresAt}
                  data-motion-exempt="true"
                  x={1}
                  y={1}
                  width={Math.max(0, chipSize.width - 2)}
                  height={Math.max(0, chipSize.height - 2)}
                  rx={Math.max(0, (chipSize.height - 2) / 2)}
                  ry={Math.max(0, (chipSize.height - 2) / 2)}
                  fill="none"
                  stroke={theme.elevate(theme.palette.background.paper, 21)}
                  strokeWidth={2}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray={1}
                  style={
                    {
                      "--motion-duration": `${countdown.durationMs}ms`,
                    } as CSSProperties
                  }
                  sx={{
                    animation: `${countdownAnimation} ${countdown.durationMs}ms linear forwards`,
                  }}
                />
              </Box>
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
