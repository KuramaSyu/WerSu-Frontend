#!/usr/bin/env python3
"""Generate the WerSu "W" brand mark.

Writes the standalone SVG asset, the static favicon SVG, and the React
component from the same geometry so the icon can be tweaked in one place and
regenerated.

Usage:
    python3 scripts/generate_wersu_w.py
    python3 scripts/generate_wersu_w.py --check
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

CANVAS = 512
MIRROR_AXIS = 512 / 2

# Left-hand outer leg: (x, y, width, height, angle, center_x, center_y)
OUTER_LEG = (91, 84.29, 66, 306.43, -18.26, 124, 237.5)
# Inner legs are combined into the central one-piece pyramid shape. They are
# pivoted on the bottom center near the comma cut-out and tilted well away from
# vertical so their outer edges meet at a (rounded) apex at the top.
INNER_BOTTOM_CENTER = (179, 383)
INNER_WIDTH = 84
INNER_HEIGHT = 270
INNER_ANGLE = 24
INNER_LEG = (
    INNER_BOTTOM_CENTER[0] - INNER_WIDTH / 2,
    INNER_BOTTOM_CENTER[1] - INNER_HEIGHT,
    INNER_WIDTH,
    INNER_HEIGHT,
    INNER_ANGLE,
    INNER_BOTTOM_CENTER[0],
    INNER_BOTTOM_CENTER[1],
)
CORNER_RADIUS = 14
NOTCH_RADIUS = 4

COMMA_X = 179
COMMA_Y = 383
COMMA_CUT_Y = 385
COMMA_CIRCLE_RADIUS = 32
COMMA_SCALE = 1.2
COMMA_CUT_RADIUS = 54
COMMA_TAIL = (
    "M 16.2 9.8 C 17.4 35 4.2 53.2 -29.4 65.8 "
    "C -12.6 49 -3.4 32.2 -10.6 14 Z"
)

MIRROR = "translate(512 0) scale(-1 1)"
CUTOUT_ID = "wersu-w-cutout"


def rotate(x: float, y: float, cx: float, cy: float, angle: float) -> tuple[float, float]:
    radians = math.radians(angle)
    dx, dy = x - cx, y - cy
    return (
        cx + dx * math.cos(radians) - dy * math.sin(radians),
        cy + dx * math.sin(radians) + dy * math.cos(radians),
    )


def mirror_x(point: tuple[float, float]) -> tuple[float, float]:
    return (MIRROR_AXIS * 2 - point[0], point[1])


def line_intersection(
    p1: tuple[float, float],
    p2: tuple[float, float],
    q1: tuple[float, float],
    q2: tuple[float, float],
) -> tuple[float, float]:
    x1, y1 = p1
    x2, y2 = p2
    x3, y3 = q1
    x4, y4 = q2
    denominator = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / denominator
    py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / denominator
    return (px, py)


def rounded_polygon_path(
    points: list[tuple[float, float]], radii: list[float]
) -> str:
    """Return an SVG path for a clockwise polygon with quadratic rounded corners."""
    count = len(points)

    def unit(vector: tuple[float, float]) -> tuple[float, float]:
        length = math.hypot(*vector)
        return (vector[0] / length, vector[1] / length)

    corners = []
    for index, point in enumerate(points):
        radius = radii[index]
        previous = points[(index - 1) % count]
        following = points[(index + 1) % count]
        if radius <= 0:
            corners.append((point, None, None))
            continue
        incoming = unit((previous[0] - point[0], previous[1] - point[1]))
        outgoing = unit((following[0] - point[0], following[1] - point[1]))
        start = (point[0] + incoming[0] * radius, point[1] + incoming[1] * radius)
        end = (point[0] + outgoing[0] * radius, point[1] + outgoing[1] * radius)
        corners.append((start, point, end))

    parts = []
    for index, (start, control, end) in enumerate(corners):
        command = "M" if index == 0 else "L"
        parts.append(f"{command} {start[0]:.2f} {start[1]:.2f}")
        if control is not None:
            parts.append(
                f"Q {control[0]:.2f} {control[1]:.2f} {end[0]:.2f} {end[1]:.2f}"
            )
    parts.append("Z")
    return " ".join(parts)


def rotated_corners(leg: tuple[float, ...]) -> list[tuple[float, float]]:
    x, y, width, height, angle, cx, cy = leg
    return [
        rotate(x, y, cx, cy, angle),
        rotate(x + width, y, cx, cy, angle),
        rotate(x + width, y + height, cx, cy, angle),
        rotate(x, y + height, cx, cy, angle),
    ]


def outer_leg_path(mirrored: bool = False) -> str:
    corners = rotated_corners(OUTER_LEG)
    if mirrored:
        corners = [mirror_x(point) for point in corners][::-1]
    return rounded_polygon_path(corners, [CORNER_RADIUS] * 4)


def central_path() -> str:
    x, y, width, height, angle, cx, cy = INNER_LEG
    top_left = rotate(x, y, cx, cy, angle)
    top_right = rotate(x + width, y, cx, cy, angle)
    bottom_right = rotate(x + width, y + height, cx, cy, angle)
    bottom_left = rotate(x, y + height, cx, cy, angle)

    # Pyramid apex where the two outer edges of the inner legs meet.
    apex = line_intersection(
        bottom_left,
        top_left,
        mirror_x(bottom_left),
        mirror_x(top_left),
    )

    # Apex of the central bottom notch where the two inner edges meet.
    notch = line_intersection(
        bottom_right,
        top_right,
        mirror_x(bottom_right),
        mirror_x(top_right),
    )

    points = [
        apex,
        mirror_x(bottom_left),
        mirror_x(bottom_right),
        notch,
        bottom_right,
        bottom_left,
    ]
    radii = [
        CORNER_RADIUS,
        CORNER_RADIUS,
        CORNER_RADIUS,
        NOTCH_RADIUS,
        CORNER_RADIUS,
        CORNER_RADIUS,
    ]
    return rounded_polygon_path(points, radii)


def w_path() -> str:
    """One SVG path (three clockwise subpaths) for the whole W silhouette."""
    return " ".join(
        [
            outer_leg_path(mirrored=False),
            central_path(),
            outer_leg_path(mirrored=True),
        ]
    )


def comma_markup_svg() -> str:
    comma = (
        f'  <g fill="#fff" transform="translate({COMMA_X} {COMMA_Y}) '
        f'scale({COMMA_SCALE})">\n'
        f'    <circle cx="0" cy="0" r="{COMMA_CIRCLE_RADIUS}"/>\n'
        f'    <path d="{COMMA_TAIL}"/>\n'
        f"  </g>\n"
    )
    reflected_x = CANVAS - COMMA_X
    comma += (
        f'  <g fill="#fff" transform="translate({reflected_x} {COMMA_Y}) '
        f'scale({COMMA_SCALE})">\n'
        f'    <circle cx="0" cy="0" r="{COMMA_CIRCLE_RADIUS}"/>\n'
        f'    <path d="{COMMA_TAIL}"/>\n'
        f"  </g>\n"
    )
    return comma


def generate_svg() -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{CANVAS}" height="{CANVAS}" viewBox="0 0 {CANVAS} {CANVAS}">
  <title>WerSu W</title>
  <defs>
    <mask id="{CUTOUT_ID}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="0" y="0" width="{CANVAS}" height="{CANVAS}">
      <rect width="{CANVAS}" height="{CANVAS}" fill="#fff"/>
      <g fill="#000">
        <circle cx="{COMMA_X}" cy="{COMMA_CUT_Y}" r="{COMMA_CUT_RADIUS}"/>
        <g transform="{MIRROR}">
          <circle cx="{COMMA_X}" cy="{COMMA_CUT_Y}" r="{COMMA_CUT_RADIUS}"/>
        </g>
      </g>
    </mask>
  </defs>
  <path fill="#fff" mask="url(#{CUTOUT_ID})" d="{w_path()}"/>
{comma_markup_svg()}</svg>
"""


def generate_tsx() -> str:
    reflected_x = CANVAS - COMMA_X
    return f'''import React from "react";

// Generated by scripts/generate_wersu_w.py. Do not edit by hand.

/**
 * WerSu "W" brand mark.
 *
 * A large W drawn as a single path, with the two inner legs merged into one
 * rounded, pyramid-shaped central peak. The two bottom lobes carry a rounded
 * cut-out with a comma nested in each one, so the commas read as the valleys
 * of the W.
 *
 * The mark has two colour slots so it can be painted as a monochrome
 * glyph or as a two-tone brand icon where the theme is available.
 */

const W_PATH =
  "{w_path()}";

const MIRROR = "{MIRROR}";

const COMMAS = [
  {{ x: {COMMA_X}, y: {COMMA_Y} }},
  {{ x: {reflected_x}, y: {COMMA_Y} }},
] as const;

const COMMA_TAIL =
  "{COMMA_TAIL}";

const CUTOUT_ID = "{CUTOUT_ID}";

export interface WerSuWProps extends Omit<
  React.SVGProps<SVGSVGElement>,
  "color"
> {{
  /** Square size for the mark. Defaults to filling its container (100%). */
  size?: number | string;
  /** Colour of the W silhouette. Defaults to white. */
  letter?: string;
  /** Colour of the two commas. Defaults to white. */
  comma?: string;
  /** Accessible label. Pass `null` to mark it purely decorative. */
  title?: string | null;
}}

export const WerSuW: React.FC<WerSuWProps> = ({{
  size,
  letter = "#FAFAFA",
  comma = "#FAFAFA",
  title = "WerSu",
  style,
  ...rest
}}) => {{
  return (
    <svg
      viewBox="0 0 {CANVAS} {CANVAS}"
      role="img"
      aria-label={{title ?? undefined}}
      aria-hidden={{title === null ? true : undefined}}
      focusable="false"
      style={{{{
        width: "100%",
        height: "100%",
        ...(size !== undefined ? {{ width: size, height: size }} : {{}}),
        ...style,
      }}}}
      {{...rest}}
    >
      <defs>
        <mask
          id={{CUTOUT_ID}}
          maskUnits="userSpaceOnUse"
          maskContentUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="{CANVAS}"
          height="{CANVAS}"
        >
          <rect width="{CANVAS}" height="{CANVAS}" fill="#fff" />
          <g fill="#000">
            <circle cx={{COMMAS[0].x}} cy="{COMMA_CUT_Y}" r="{COMMA_CUT_RADIUS}" />
            <g transform={{MIRROR}}>
              <circle cx={{COMMAS[0].x}} cy="{COMMA_CUT_Y}" r="{COMMA_CUT_RADIUS}" />
            </g>
          </g>
        </mask>
      </defs>
      <path fill={{letter}} mask={{`url(#${{CUTOUT_ID}})`}} d={{W_PATH}} />
      {{COMMAS.map(({{ x, y }}) => (
        <g
          key={{x}}
          transform={{`translate(${{x}} ${{y}}) scale({COMMA_SCALE})`}}
          fill={{comma}}
        >
          <circle cx="0" cy="0" r="{COMMA_CIRCLE_RADIUS}" />
          <path d={{COMMA_TAIL}} />
        </g>
      ))}}
    </svg>
  );
}};

export default WerSuW;
'''


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    repo_root = Path(__file__).resolve().parent.parent
    parser.add_argument(
        "--svg",
        type=Path,
        default=repo_root / "src/public/assets/WerSu-W-Icon.svg",
        help="Output SVG path.",
    )
    parser.add_argument(
        "--favicon",
        type=Path,
        default=repo_root / "src/public/favicon.svg",
        help="Output static favicon SVG path.",
    )
    parser.add_argument(
        "--tsx",
        type=Path,
        default=repo_root / "src/src/components/WerSuW.tsx",
        help="Output React component path.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Exit non-zero if the generated files differ from disk.",
    )
    args = parser.parse_args()

    outputs = {
        args.svg: generate_svg(),
        args.favicon: generate_svg(),
        args.tsx: generate_tsx(),
    }

    if args.check:
        stale = []
        for path, content in outputs.items():
            if not path.exists() or path.read_text() != content:
                stale.append(str(path))
        if stale:
            print("Out of date:\\n  " + "\\n  ".join(stale), file=sys.stderr)
            return 1
        return 0

    for path, content in outputs.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content)
        print(f"Wrote {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
