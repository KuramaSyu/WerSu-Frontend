import type { CSSProperties } from "react";
import { Box, keyframes, useTheme } from "@mui/material";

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

export interface CountdownOutlineProps {
  width: number;
  height: number;
  expiresAt: number;
  durationMs: number;
}

/** SVG pill outline that drains over the chip's remaining lifetime. */
export const CountdownOutline = ({
  width,
  height,
  expiresAt,
  durationMs,
}: CountdownOutlineProps) => {
  const theme = useTheme();
  if (width <= 0 || height <= 0) return null;

  return (
    <Box
      component="svg"
      aria-hidden
      data-testid="smart-text-replacement-countdown"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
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
        key={expiresAt}
        data-motion-exempt="true"
        x={1}
        y={1}
        width={Math.max(0, width - 2)}
        height={Math.max(0, height - 2)}
        rx={Math.max(0, (height - 2) / 2)}
        ry={Math.max(0, (height - 2) / 2)}
        fill="none"
        stroke={theme.elevate(theme.palette.background.paper, 21)}
        strokeWidth={2}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
        style={
          {
            "--motion-duration": `${durationMs}ms`,
          } as CSSProperties
        }
        sx={{
          animation: `${countdownAnimation} ${durationMs}ms linear forwards`,
        }}
      />
    </Box>
  );
};
