import { ReactNodeViewRenderer } from "@tiptap/react";
import { StatusIcon } from "../StatusIcon";
import { StatusIconNodeView } from "../controllers/StatusIconNodeView";

/** Live-editor version of the inline status-icon node. */
export const CustomStatusIcon = StatusIcon.extend({
  addNodeView() {
    return ReactNodeViewRenderer(StatusIconNodeView);
  },
});

export default CustomStatusIcon;
