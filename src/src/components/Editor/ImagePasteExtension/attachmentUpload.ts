import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { waitForImagePermission } from "../../../utils/waitForImagePermission";
import { AttachmentPlaceholder } from "./AttachmentPlaceholder";

/**
 * Builds the replacement node for an uploaded file: an image node for
 * images, a link text node for other attachments.
 */
export function getNodeByFileType(
  contentType: string,
  fileName: string,
  url: string,
  view: EditorView,
): ProseMirrorNode {
  if (contentType.startsWith("image/")) {
    return view.state.schema.nodes.image.create({ src: url });
  }
  return view.state.schema.text(fileName, [
    view.state.schema.marks.link.create({ href: url }),
  ]);
}

/**
 * Adds a file node to the editor, with a placeholder while uploading, and
 * replaces it with the actual file.
 */
export class AttachmentUploadPipeline {
  constructor(
    private readonly view: EditorView,
    private readonly file: File,
    private readonly onUploadHook: (file: File) => Promise<string>,
    private readonly skipPermissionWait = false,
    private readonly dropPos: number | null = null,
  ) {}

  async run(): Promise<boolean> {
    const uploadID = crypto.randomUUID();
    AttachmentPlaceholder.insert(
      this.view,
      uploadID,
      this.file.name,
      this.dropPos,
    );

    const url = await this.onUploadHook(this.file);

    // Only images are served through the image endpoint, whose SpiceDB
    // permission tuple is written asynchronously after the link is created.
    // Poll until it becomes readable. Non-image attachments are served as
    // plain downloads that are available immediately; polling them never
    // yields a 200 from the image endpoint and only produced a spurious
    // "upload failed" error even though the attachment link was already valid.
    if (!this.skipPermissionWait && this.file.type.startsWith("image/")) {
      await waitForImagePermission(url).catch((error) => {
        console.error("Error while waiting for image permission:", error);
        throw new Error("Failed to upload image.");
      });
    }

    const attachmentNode = getNodeByFileType(
      this.file.type,
      this.file.name,
      url,
      this.view,
    );
    if (!attachmentNode) {
      throw new Error("Unsupported file type.");
    }

    return AttachmentPlaceholder.replace(this.view, uploadID, attachmentNode);
  }
}

export async function uploadAttachmentWithPlaceholder(
  view: EditorView,
  file: File,
  onUploadHook: (file: File) => Promise<string>,
  skipPermissionWait = false,
  dropPos: number | null = null,
): Promise<boolean> {
  return new AttachmentUploadPipeline(
    view,
    file,
    onUploadHook,
    skipPermissionWait,
    dropPos,
  ).run();
}
