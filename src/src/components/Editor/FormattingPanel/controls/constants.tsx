import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ErrorOutlinedIcon from "@mui/icons-material/ErrorOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import type { CalloutKind } from "../../CustomBlockquote";

export const IMAGE_NAMES: ReadonlySet<string> = new Set(["image"]);
export const CODE_BLOCK_NAMES: ReadonlySet<string> = new Set(["codeBlock"]);
export const BLOCKQUOTE_NAMES: ReadonlySet<string> = new Set(["blockquote"]);

// The common callout kinds exposed in the formatting rail. Every Obsidian
// kind is still parsed/serialised; this is just the quick-pick subset.
export const CALLOUT_UI_KINDS: readonly {
  kind: CalloutKind;
  label: string;
  Icon: typeof InfoOutlinedIcon;
}[] = [
  { kind: "note", label: "Note callout", Icon: InfoOutlinedIcon },
  { kind: "tip", label: "Tip callout", Icon: LightbulbOutlinedIcon },
  { kind: "success", label: "Success callout", Icon: CheckCircleOutlinedIcon },
  { kind: "warning", label: "Warning callout", Icon: WarningAmberIcon },
  { kind: "danger", label: "Danger callout", Icon: ErrorOutlinedIcon },
];
