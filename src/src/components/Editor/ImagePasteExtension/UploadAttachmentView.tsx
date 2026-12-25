import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";

export function UploadAttachmentView({ node }: NodeViewProps) {
  const fileName = (node.attrs.fileName as string | undefined) ?? "";
  return (
    <NodeViewWrapper as="div">
      {`<!-- uploading attachment${fileName ? `: ${fileName}` : ""}... -->`}
    </NodeViewWrapper>
  );
}
