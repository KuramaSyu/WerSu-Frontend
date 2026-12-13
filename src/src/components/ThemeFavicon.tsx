import { useEffect, useRef } from "react";
import { Hourglass } from "./Hourglass";
import { useThemeStore } from "../zustand/useThemeStore";

const FAVICON_VIEWBOX = 512;
const FAVICON_PNG_SIZE = 180;

/** XMLSerializer adds a second xmlns to an SVG that already declares one. */
function dedupeXmlns(markup: string): string {
  const namespace = 'xmlns="http://www.w3.org/2000/svg"';
  return markup.replace(
    new RegExp(`${namespace}\\s+${namespace}`),
    namespace,
  );
}

/** Replace every icon link so tab + bookmark pick up the themed bitmap. */
function updateIconLinks(href: string, type: string): void {
  const links = document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
  for (const link of links) {
    link.type = type;
    link.href = href;
    link.removeAttribute("sizes");
  }
}

/** Keep the iOS/Safari touch icon in sync as well. */
function updateTouchIcon(href: string): void {
  document
    .querySelector<HTMLLinkElement>("#app-touch-icon")
    ?.setAttribute("href", href);
}

/**
 * Keeps the browser-tab / bookmark icon in sync with the active theme.
 *
 * The favicon is a serialised copy of the hourglass brand mark: the frame
 * is painted with the theme's primary colour and the sand inside it with
 * the theme's primary text colour. It has to be a data URI because an
 * external favicon cannot inherit the app's runtime theme.
 *
 * The SVG is set immediately for the tab; a PNG raster of the same SVG
 * follows because browser bookmark stores are more reliable with bitmap
 * favicons than with `image/svg+xml`.
 */
export const ThemeFavicon: React.FC = () => {
  const theme = useThemeStore((s) => s.theme);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    let cancelled = false;
    const serialized = dedupeXmlns(
      new XMLSerializer().serializeToString(svg),
    );
    const svgHref = `data:image/svg+xml,${encodeURIComponent(serialized)}`;

    updateIconLinks(svgHref, "image/svg+xml");

    const canvas = document.createElement("canvas");
    canvas.width = FAVICON_PNG_SIZE;
    canvas.height = FAVICON_PNG_SIZE;
    const context = canvas.getContext("2d");
    if (!context) return;

    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      context.clearRect(0, 0, FAVICON_PNG_SIZE, FAVICON_PNG_SIZE);
      context.drawImage(image, 0, 0, FAVICON_PNG_SIZE, FAVICON_PNG_SIZE);
      const pngHref = canvas.toDataURL("image/png");
      updateIconLinks(pngHref, "image/png");
      updateTouchIcon(pngHref);
    };
    image.src = svgHref;

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [theme]);

  return (
    <div
      aria-hidden
      style={{
        position: "fixed",
        width: 0,
        height: 0,
        overflow: "hidden",
        opacity: 0,
        pointerEvents: "none",
      }}
    >
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        width="64"
        height="64"
        viewBox={`0 0 ${FAVICON_VIEWBOX} ${FAVICON_VIEWBOX}`}
      >
        <Hourglass
          size={FAVICON_VIEWBOX}
          outline={theme.palette.primary.main}
          sand={theme.palette.text.primary}
          title={null}
        />
      </svg>
    </div>
  );
};

export default ThemeFavicon;
