import type { Theme } from "@mui/material/styles";
import type { CalloutKind } from "../CustomBlockquote";

/** Type-specific accent colour for a callout, grouped by semantic meaning. */
export class CalloutAccentResolver {
  static resolve(activeTheme: Theme, kind: CalloutKind): string {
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
  }
}
