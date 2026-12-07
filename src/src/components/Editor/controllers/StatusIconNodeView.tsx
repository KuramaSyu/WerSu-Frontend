import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import RemoveCircleIcon from "@mui/icons-material/RemoveCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InfoIcon from "@mui/icons-material/Info";
import { normalizeStatusIconKind, type StatusIconKind } from "../StatusIcon";

const ICONS: Record<
  StatusIconKind,
  {
    Icon: typeof RemoveCircleIcon;
    label: string;
    color: "error" | "success" | "info";
  }
> = {
  remove: { Icon: RemoveCircleIcon, label: "Remove", color: "error" },
  cancel: { Icon: CancelIcon, label: "Cancel", color: "error" },
  check: { Icon: CheckCircleIcon, label: "Check", color: "success" },
  info: { Icon: InfoIcon, label: "Info", color: "info" },
};

/** Renders an inline status token as its MUI icon. */
export function StatusIconNodeView({ node, selected }: NodeViewProps) {
  const kind = normalizeStatusIconKind(node.attrs.kind);
  const { Icon, label, color } = ICONS[kind];

  return (
    <NodeViewWrapper
      as="span"
      data-status-icon={kind}
      style={{
        display: "inline-flex",
        alignItems: "center",
        verticalAlign: "text-bottom",
        lineHeight: 1,
        marginInline: "0.1em",
        outline: selected ? "2px solid currentColor" : undefined,
        borderRadius: 3,
      }}
    >
      <Icon
        fontSize="inherit"
        color={color}
        aria-label={label}
        titleAccess={label}
      />
    </NodeViewWrapper>
  );
}
