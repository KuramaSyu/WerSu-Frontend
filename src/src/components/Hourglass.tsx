import React from "react";

/**
 * Hourglass brand mark.
 *
 * The artwork is split into the outer frame (two caps + the hourglass
 * silhouette) and the two sand shapes inside it. Each layer takes its own
 * colour so the mark can be painted as a solid-white glyph by default, or
 * as a two-tone brand mark (frame + sand) where the theme is available.
 *
 * The fills default to white, which keeps the standalone/preview rendering
 * monochrome; the browser tab icon passes the active theme colours.
 */

export const HOURGLASS_OUTLINE = "m372.9 460.3h-1.792v-52.54c0-71.42-54.91-111-83.84-131.4l-2.304-1.6c-11.33-8.192-17.34-18.37-17.34-30.21 0-11.01 5.888-20.67 17.34-28.61l4.032-2.88c27.65-18.94 82.11-57.02 82.11-129.5v-31.55h1.792c8.32 0 15.42-6.592 15.42-14.91 0-8.32-6.784-14.02-15.17-14.02h-234.2c-8.384 0-14.85 5.696-14.85 14.02 0 8.32 7.424 14.91 15.42 14.91h1.536v31.55c0 72.51 54.46 110.6 81.79 129.5l4.032 2.88c11.9 7.936 18.18 17.6 18.18 28.61 0 11.84-6.272 22.34-18.18 30.21l-2.048 1.6c-29.38 20.67-84.1 60.35-84.1 131.4v52.54h-1.536c-8.32 0-15.1 6.144-15.1 14.27 0 8.32 7.104 14.98 14.85 14.98h234.2c8.064 0 15.17-6.656 15.17-14.98 0-8.128-7.104-14.27-15.42-14.27zm-221.4-52.54c0-66.05 50.62-103 79.1-123.6l2.24-1.6c14.4-10.05 21.31-23.23 21.31-38.02 0-14.34-7.616-27.01-22.27-37.25l-4.032-2.88c-25.47-17.47-75.65-54.02-75.65-120.9 0-11.46 0.512-22.78 1.28-31.55h204.7c0.832 1.728 1.152 3.648 1.152 5.952 0.512 8.064 0.896 16.9 0.896 25.6 0 66.88-49.98 103.4-75.65 120.9l-4.032 2.88c-14.91 9.856-22.46 22.34-22.46 37.25 0 14.78 7.36 27.97 21.57 38.02l2.432 1.6c27.84 19.58 78.59 57.54 78.59 123.6 0 19.26-0.64 38.98-1.664 52.54h-205.1c-0.704-2.752-1.088-6.848-1.344-11.78-0.64-13.63-1.088-28.29-1.088-40.77z";

export const HOURGLASS_SAND_TOP = "m287 193.9c-10.56-1.728-21.25-2.496-31.36-2.496-10.82 0-21.95 0.768-31.87 2.496l31.87 19.97 31.36-19.97z";

export const HOURGLASS_SAND_BOTTOM = "m174.1 458.9h163.1c9.408 0 16.51-7.424 16.64-16.38l0.832-28.42c0.128-3.52-1.792-5.696-5.12-7.104-26.5-12.48-51.52-26.82-73.34-42.88-7.104-5.312-13.7-9.664-18.3-12.03-1.216-31.81-1.216-67.14-0.32-97.92h-2.624c0.896 31.42 0.448 68.35-0.896 97.66-5.568 3.136-12.99 7.744-20.1 12.99-21.95 16.51-48.19 31.62-73.02 43.2-2.944 1.344-4.16 3.584-4.032 6.4l1.28 28.42c0.256 8.832 7.36 16.06 15.87 16.06z";

export interface HourglassProps extends Omit<
  React.SVGProps<SVGSVGElement>,
  "color"
> {
  /** Square size for the mark. Defaults to filling its container (100%). */
  size?: number | string;
  /** Colour of the outer frame. Defaults to white. */
  outline?: string;
  /** Colour of the sand inside the glass. Defaults to white. */
  sand?: string;
  /** Accessible label. Pass `null` to mark it purely decorative. */
  title?: string | null;
}

export const Hourglass: React.FC<HourglassProps> = ({
  size,
  outline = "#FAFAFA",
  sand = "#FAFAFA",
  title = "WerSu",
  style,
  ...rest
}) => {
  return (
    <svg
      viewBox="0 0 512 512"
      role="img"
      aria-label={title ?? undefined}
      aria-hidden={title === null ? true : undefined}
      focusable="false"
      style={{
        width: "100%",
        height: "100%",
        ...(size !== undefined ? { width: size, height: size } : {}),
        ...style,
      }}
      {...rest}
    >
      <path fill={outline} d={HOURGLASS_OUTLINE} />
      <path fill={sand} d={HOURGLASS_SAND_TOP} />
      <path fill={sand} d={HOURGLASS_SAND_BOTTOM} />
    </svg>
  );
};

export default Hourglass;
