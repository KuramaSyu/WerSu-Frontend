import type { ReactNode } from "react";
import FormatBoldIcon from "@mui/icons-material/FormatBold";
import FormatItalicIcon from "@mui/icons-material/FormatItalic";
import StrikeThroughIcon from "@mui/icons-material/FormatStrikethrough";
import FormatClearIcon from "@mui/icons-material/FormatClear";
import CodeIcon from "@mui/icons-material/Code";
import BorderColorIcon from "@mui/icons-material/BorderColor";
import {
  IconColumnInsertLeft,
  IconColumnInsertRight,
  IconColumnRemove,
  IconRowInsertBottom,
  IconRowInsertTop,
  IconRowRemove,
  IconTableOff,
  IconTransitionBottom,
  IconTransitionLeft,
  IconTransitionRight,
  IconTransitionTop,
} from "@tabler/icons-react";

/**
 * Resolves icon names (strings, so the pure strategy layer stays free of
 * JSX) to rendered icons. One registry shared by bubble menus and
 * right-click table commands so both surfaces agree on every glyph.
 */
export class EditorIconRegistry {
  private readonly icons: Record<string, () => ReactNode> = {
    "format-bold": () => <FormatBoldIcon fontSize="small" />,
    "format-italic": () => <FormatItalicIcon fontSize="small" />,
    "format-strikethrough": () => <StrikeThroughIcon fontSize="small" />,
    "format-clear": () => <FormatClearIcon fontSize="small" />,
    code: () => <CodeIcon fontSize="small" />,
    highlight: () => <BorderColorIcon fontSize="small" />,
    "row-insert-top": () => <IconRowInsertTop size={18} />,
    "row-insert-bottom": () => <IconRowInsertBottom size={18} />,
    "row-remove": () => <IconRowRemove size={18} />,
    "row-move-up": () => <IconTransitionTop size={18} />,
    "row-move-down": () => <IconTransitionBottom size={18} />,
    "column-insert-left": () => <IconColumnInsertLeft size={18} />,
    "column-insert-right": () => <IconColumnInsertRight size={18} />,
    "column-remove": () => <IconColumnRemove size={18} />,
    "column-move-left": () => <IconTransitionLeft size={18} />,
    "column-move-right": () => <IconTransitionRight size={18} />,
    "table-remove": () => <IconTableOff size={18} />,
  };

  get(name: string): ReactNode {
    // Typo fallback renders a neutral icon instead of nothing.
    return (this.icons[name] ?? (() => <FormatClearIcon fontSize="small" />))();
  }
}

const registry = new EditorIconRegistry();

export function iconForName(name: string): ReactNode {
  return registry.get(name);
}
