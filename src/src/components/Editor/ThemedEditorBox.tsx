import {
  alpha,
  Box,
  darken,
  lighten,
  Paper,
  Popper,
  Typography,
} from "@mui/material";
import { M1, M2 } from "../../statics";
import { CodeBlockThemer } from "./CodeBlockThemer";
import { useEditorSettings } from "../../zustand/useEditorSettings";
import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import type { latex } from "codemirror-lang-latex";
import { useThemeStore } from "../../zustand/useThemeStore";
import { useAppearanceSettings } from "../../zustand/useAppearanceSettings";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { loadCodeBlockTheme } from "./lowlight";
import {
  CALLOUT_KINDS,
  calloutIconMask,
  type CalloutKind,
} from "./CustomBlockquote";

export const ThemedEditorBox = ({
  children,
  editor,
}: {
  children: React.ReactNode;
  editor: Editor | null;
}) => {
  const { editMode } = useEditorSettings();
  const { isMobile } = useBreakpoint();
  const { theme } = useThemeStore();
  const { codeBlockThemeLight, codeBlockThemeDark } = useAppearanceSettings();
  const codeBlockTheme =
    theme.palette.mode === "dark" ? codeBlockThemeDark : codeBlockThemeLight;
  // Inject the scoped CSS once per theme change.
  useEffect(() => {
    loadCodeBlockTheme(codeBlockTheme);
  }, [codeBlockTheme]);

  // Type-specific accent. Grouped by semantic meaning so errors stay red,
  // warnings amber, tips/success green, and informational notes blue.
  const calloutAccent = (activeTheme: typeof theme, kind: CalloutKind) => {
    const palette = activeTheme.palette;
    switch (kind) {
      case "tip":
      case "success":
      case "example":
        return palette.success.main;
      case "question":
      case "warning":
        return palette.warning.main;
      case "failure":
      case "danger":
      case "bug":
        return palette.error.main;
      case "important":
        return palette.secondary.main;
      case "quote":
        return palette.primary.main;
      case "note":
      case "abstract":
      case "info":
      case "todo":
      default:
        return palette.info.main;
    }
  };

  return (
    <Box
      sx={{
        //backgroundColor: theme.palette.background.paper,
        color: theme.palette.text.primary,
        //border: `1px solid ${theme.palette.divider}`,
        borderRadius: theme.shape.borderRadius,
        // p: M2,
        my: theme.spacing(2), // spacing top and bottom
        // On mobile the editor is full-bleed, so drop the right inset;
        // the ProseMirror gutter provides symmetric inner padding instead.
        mr: isMobile ? 0 : theme.spacing(2), // spacing right

        // Disable the border around the editor
        "& .ProseMirror": {
          outline: "none",
        },

        "& .tiptap": {
          // table header background
          "--gray-1": theme.palette.background.paper,
          "--gray-2": theme.palette.action.selected,
          // border of tables
          "--gray-3": theme.palette.divider,

          "--purple": theme.palette.primary.main,
          // Colour of the check mark drawn on a completed task-list box.
          "--task-check-mark": theme.palette.primary.contrastText,

          // give the outer table border the same thickness
          "& div[data-node-view-content-react]": {
            border: "1px solid var(--gray-3)",
          },

          "& th, & td": {
            border: "1px solid var(--gray-3)",
            padding: `0 ${M2}`,
          },

          // Right-clicked element highlight. Each rule targets the real
          // element, so the border matches its shape and width.
          "& .editor-context-target-codeBlock": {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: "2px",
            borderRadius: theme.shape.borderRadius,
          },
          // For tables the decoration lands on the table element itself,
          // so outline it directly. No radius, to match the square table.
          "& .editor-context-target-table": {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: "2px",
            borderRadius: 0,
          },
          "& .editor-context-target-image img": {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: "2px",
            borderRadius: theme.shape.borderRadius,
          },

          // Merge hover preview: the surviving bullet uses the primary
          // colour, the consumed one the secondary colour, with a merge
          // glyph sitting on the seam between them.
          "& .editor-list-merge-primary": {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: "1px",
            borderRadius: theme.shape.borderRadius,
            backgroundColor: alpha(theme.palette.primary.main, 0.08),
          },
          "& .editor-list-merge-secondary": {
            outline: `2px solid ${theme.palette.secondary.main}`,
            outlineOffset: "1px",
            borderRadius: theme.shape.borderRadius,
            backgroundColor: alpha(theme.palette.secondary.main, 0.08),
          },
          "& .editor-list-merge-symbol": {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: 0,
            position: "relative",
            zIndex: 5,
            pointerEvents: "none",
            color: theme.palette.primary.main,
          },
          "& .editor-list-merge-symbol svg": {
            width: 20,
            height: 20,
            transform: "translateY(-50%)",
            padding: "2px",
            boxSizing: "content-box",
            backgroundColor: theme.palette.background.paper,
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: "50%",
          },

          "& th": {
            backgroundColor: "var(--gray-1)",
            fontWeight: 600,
          },

          // links
          "& a": {
            color: alpha(theme.palette.primary.light, 0.85),
            fontWeight: 500,
            textDecoration: "underline",
            textDecorationColor: alpha(theme.palette.primary.light, 0.85),
            textUnderlineOffset: "0.15em",
          },
          "& a:hover": {
            color: theme.palette.primary.light,
            textDecorationColor: theme.palette.primary.light,
          },

          "& code": {
            backgroundColor: theme.palette.background.paper,
            color: lighten(theme.palette.secondary.main, 0.2),
            padding: theme.spacing(0.25, 0.5),
            borderRadius: theme.shape.borderRadius,
          },

          // Plain blockquote ("cite") styled like BookStack: a coloured
          // vertical bar on the left, a matching quote glyph, and a subtly
          // tinted background. Callouts get their own type-specific icon
          // treatment below.
          "& blockquote:not([data-callout])": {
            position: "relative",
            mx: 0,
            my: theme.spacing(1.5),
            py: theme.spacing(1),
            pr: theme.spacing(1.5),
            // Fixed offset (not theme.spacing, which scales exponentially)
            // sized to the icon's left inset + 26px width + a small gap.
            pl: "2.75rem",
            borderLeft: `4px solid ${theme.palette.primary.main}`,
            borderRadius: "4px",
            backgroundColor: alpha(
              theme.palette.text.primary,
              theme.palette.mode === "dark" ? 0.08 : 0.04,
            ),
            color: theme.palette.text.primary,

            // Keep paragraph rhythm tight inside the quote.
            "& p": {
              my: theme.spacing(0.5),
            },

            // Quote glyph, painted with the primary colour via a mask so
            // it follows the active theme. `pointer-events: none` keeps it
            // out of text-selection / editing interactions.
            "&::before": {
              content: '""',
              position: "absolute",
              top: theme.spacing(1),
              left: theme.spacing(1.5),
              width: 26,
              height: 26,
              backgroundColor: theme.palette.primary.main,
              pointerEvents: "none",
              maskImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='white' d='M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z'/%3E%3C/svg%3E\")",
              WebkitMaskImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='white' d='M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z'/%3E%3C/svg%3E\")",
              maskRepeat: "no-repeat",
              WebkitMaskRepeat: "no-repeat",
              maskSize: "contain",
              WebkitMaskSize: "contain",
            },
          },

          // Obsidian-style callouts: a coloured rail plus a small glyph in
          // the header. The accent/icon are set per kind below so the same
          // chrome works for notes, warnings, errors, success, ...
          "& blockquote[data-callout]": {
            position: "relative",
            mx: 0,
            my: theme.spacing(1.5),
            py: theme.spacing(0.75),
            pr: theme.spacing(1.5),
            pl: theme.spacing(1.5),
            borderLeft: "4px solid var(--callout-accent)",
            borderRadius: "4px",
            backgroundColor: "var(--callout-background)",
            color: theme.palette.text.primary,

            "& p": {
              my: theme.spacing(0.5),
            },

            // The header is React-owned (contentEditable=false); the body
            // is the real ProseMirror content hole.
            "& .callout-header": {
              display: "flex",
              alignItems: "center",
              gap: theme.spacing(0.75),
              minHeight: 30,
              mb: theme.spacing(0.25),
            },
            "& .callout-icon": {
              flex: "0 0 auto",
              width: 18,
              height: 18,
              backgroundColor: "var(--callout-accent)",
              maskImage: "var(--callout-icon)",
              WebkitMaskImage: "var(--callout-icon)",
              maskRepeat: "no-repeat",
              WebkitMaskRepeat: "no-repeat",
              maskSize: "contain",
              WebkitMaskSize: "contain",
            },
            "& .callout-title": {
              flex: 1,
              minWidth: 0,
              p: 0,
              border: 0,
              outline: 0,
              background: "transparent",
              color: "inherit",
              font: "inherit",
              fontWeight: 600,
              // The editor hides the native caret (the animated overlay
              // paints it). The title is a real input outside that overlay,
              // so give it its own visible caret.
              caretColor: `${theme.palette.text.primary} !important`,
              "&::placeholder": {
                color: alpha(theme.palette.text.primary, 0.45),
                fontWeight: 600,
              },
            },
            "& .callout-toggle": {
              flex: "0 0 auto",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 28,
              height: 28,
              p: 0,
              border: 0,
              borderRadius: theme.shape.borderRadius,
              background: "transparent",
              color: "var(--callout-accent)",
              cursor: "pointer",
              "&:hover": {
                backgroundColor: alpha(theme.palette.text.primary, 0.08),
              },
              "& svg": {
                transition: theme.transitions.create("transform", {
                  duration: theme.transitions.duration.shortest,
                }),
              },
            },
            "& .callout-toggle svg": {
              transform: "rotate(180deg)",
            },
            "&.is-collapsed .callout-toggle svg": {
              transform: "rotate(0deg)",
            },
            "&.is-collapsed .callout-body": {
              display: "none",
            },
            "& .callout-body": {
              mt: theme.spacing(0.25),
            },
            "& .callout-collapsed-hint": {
              display: "block",
              mt: theme.spacing(0.5),
              color: alpha(theme.palette.text.primary, 0.55),
              fontSize: "0.8em",
              fontStyle: "italic",
            },
            "&.is-selected": {
              outline: `2px solid var(--callout-accent)`,
              outlineOffset: "1px",
            },
          },

          ...(Object.fromEntries(
            CALLOUT_KINDS.map((kind) => {
              const accent = calloutAccent(theme, kind);
              return [
                `& blockquote[data-callout="${kind}"]`,
                {
                  "--callout-accent": accent,
                  "--callout-icon": calloutIconMask(kind),
                  "--callout-background": alpha(
                    accent,
                    theme.palette.mode === "dark" ? 0.14 : 0.07,
                  ),
                },
              ];
            }),
          ) as Record<string, Record<string, string>>),

          // set background to latex box on hover
          "& .tiptap-mathematics-render": {
            position: "relative",
            // mb: 3,
            borderRadius: theme.shape.borderRadius,
            transition: theme.transitions.create("background-color", {
              duration: theme.transitions.duration.standard,
            }),

            ...(editMode && {
              // marks the node with a background
              "&:hover": {
                backgroundColor: theme.palette.action.hover,
                cursor: "pointer",
              },

              // renders tooltip with latex code
              "&:hover::after": {
                content: "attr(data-latex)",

                opacity: 1,
                // show the tooltop in the middle above
                position: "absolute",
                bottom: "100%",
                left: "50%",
                transform: "translateX(-50%)",

                backgroundColor: theme.blendWithContrast(
                  theme.palette.background.paper,
                  0.2,
                  undefined,
                ),
                borderRadius: theme.shape.borderRadius,

                // padding around the tooltip and margin between tooltip and math node
                padding: theme.spacing(0.5, 1),
                mb: theme.spacing(0.5),

                // keep in one line, small font and monospace
                whiteSpace: "nowrap",
                fontFamily: "monospace",
                fontSize: theme.typography.caption.fontSize,
              },
            }),
          },

          // <details> collapsible block; themed animations use theme transition tokens.
          '& [data-type="details"]': {
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "baseline",
            px: 1,
            py: 0.5,
            mr: 1,
            mb: 1,
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: theme.shape.borderRadius,
          },

          // <details>  Node view inserts a wrapper div around the summary; hide it.
          '& [data-type="details"] > div': {
            display: "contents",
          },

          // <details> Chevron toggle button.
          "& .details-toggle": {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "1.5rem",
            height: "1.5rem",
            marginRight: 0.5,
            padding: 0,
            border: 0,
            background: "transparent",
            color: "inherit",

            userSelect: "none",
            flexShrink: 0,
            transform: "rotate(0deg)",
            transformOrigin: "center",
            willChange: "transform",
            transition: theme.transitions.create(["transform"]),
          },

          // rotate <details> chevron when open
          '& [data-type="details"][class~="is-open"] .details-toggle': {
            transform: "rotate(180deg)",
          },

          // <details> Summary header — bold + flex so chevron and text align.
          "& summary": {
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
          },

          // <details> Body: animate max-height; override [hidden] so element stays in layout.
          '& [data-type="detailsContent"]': {
            display: "block",
            maxHeight: 0,
            overflow: "hidden",
            flexBasis: "100%",
            paddingLeft: `calc(1.5rem + ${theme.spacing(0.25)})`, // padding for chevron
            transition: theme.transitions.create(["all"], {
              duration: theme.transitions.duration.shortest,
            }),
          },

          // <details> Open: expand to a generous fixed max-height.
          '& [data-type="details"][class~="is-open"] [data-type="detailsContent"]':
            {
              mt: 1,
              maxHeight: "5000px", // without it it wouldnt open at all
            },

          // <details> SVG icon inside the chevron button.
          "& .details-toggle-icon": {
            cursor: "pointer",
            width: "100%",
            height: "100%",
            fill: "currentColor",
          },
        },
      }}
    >
      <Box data-cb-theme={codeBlockTheme} sx={{ display: "contents" }}>
        <CodeBlockThemer className="tiptap">{children}</CodeBlockThemer>
      </Box>
    </Box>
  );
};
