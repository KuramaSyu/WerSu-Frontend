import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { UploadAttachmentView } from "./UploadAttachmentView";

/**
 * Custom node used as a placeholder while the actual image is
 * downloading/uploading.
 */
export const UploadAttachmentNode = Node.create({
  name: "uploadAttachment",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      id: {},
      fileName: {},
      progress: { default: 0 },
      error: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "upload-attachment" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["upload-attachment", mergeAttributes(HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(UploadAttachmentView);
  },
});
