import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { uploadAttachmentWithPlaceholder } from "./attachmentUpload";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    attachment: {
      uploadAttachment: (file: File) => ReturnType;
    };
  }
}

type UploadHook = (file: File) => Promise<string>;
type MessageSetter = (
  message: string,
  severity: "error" | "warning" | "info",
) => void;

/** Handles dropped files, inserting placeholders at the drop position. */
class PasteUploadDropHandler {
  constructor(
    private readonly view: EditorView,
    private readonly onUploadHook: UploadHook,
    private readonly setMessage: MessageSetter,
    private readonly skipPermissionWait: boolean,
  ) {}

  handle(event: DragEvent): boolean {
    const hasFiles =
      event.dataTransfer?.files && event.dataTransfer.files.length > 0;
    if (!hasFiles) {
      // this could happen, when an div img was dragged within the editor.
      // this is not handled here, but in the FileHandler Extension
      return false;
    }

    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length === 0) {
      return false;
    }

    event.preventDefault();
    console.log(
      `dropped a file - try to upload it: ${files.map((f) => f.name).join(", ")}`,
    );

    // Insert the placeholder where the pointer actually released,
    // not at the current selection (which can be somewhere else
    // entirely, e.g. after a click elsewhere or a stale caret).
    const dropPos =
      this.view.posAtCoords({
        left: event.clientX,
        top: event.clientY,
      })?.pos ?? null;

    // use foreach to process them async. Placeholders are
    // inserted synchronously before the upload awaits, so the
    // index offset keeps a multi-file drop in the original order.
    files.forEach(async (file, index) => {
      try {
        await uploadAttachmentWithPlaceholder(
          this.view,
          file,
          this.onUploadHook,
          this.skipPermissionWait,
          dropPos != null ? dropPos + index : null,
        );
      } catch (error) {
        if (error instanceof Error) {
          console.error("Error while uploading dropped file:", error);
          this.setMessage(
            `Failed to upload the dropped file: ${file.name}`,
            "error",
          );
        }
      }
    });
    return true;
  }
}

/** Handles pasted files, inserting placeholders at the current selection. */
class PasteUploadPasteHandler {
  constructor(
    private readonly view: EditorView,
    private readonly onUploadHook: UploadHook,
    private readonly setMessage: MessageSetter,
    private readonly skipPermissionWait: boolean,
  ) {}

  handle(event: ClipboardEvent): boolean {
    console.log(`process paste of file: ${event.clipboardData}`);
    event.preventDefault();
    const files = Array.from(event.clipboardData?.files || []);
    if (files.length === 0) {
      return false;
    }

    event.preventDefault(); // prevent default paste behavior

    files.forEach(async (file) => {
      try {
        await uploadAttachmentWithPlaceholder(
          this.view,
          file,
          this.onUploadHook,
          this.skipPermissionWait,
        );
      } catch (error) {
        if (error instanceof Error) {
          this.setMessage(error.message, "error");
        }
      }
    });
    return true;
  }
}

/**
 * Factory function to create a paste upload extension for a Tiptap editor
 * with a dynamic upload function.
 */
export function getPasteUploadExtension(
  onUploadHook: UploadHook,
  setMessage: MessageSetter,
  // Public-share sessions authorize image reads with a per-attachment
  // JWT that ImageNodeView fetches lazily. There is no SpiceDB tuple to
  // wait for, and the raw URL will 401 until that happens, so skip the
  // retry loop rather than stalling the insert for ~25s.
  skipPermissionWait = false,
): Extension {
  return Extension.create({
    name: "pasteUpload",

    addCommands() {
      return {
        uploadAttachment:
          (file: File) =>
          ({ editor }) => {
            void uploadAttachmentWithPlaceholder(
              editor.view,
              file,
              onUploadHook,
              skipPermissionWait,
            ).catch((error) => {
              if (error instanceof Error) {
                setMessage(
                  `Failed to upload the file: ${error.message}`,
                  "error",
                );
              }
            });
            return true;
          },
      };
    },

    addProseMirrorPlugins() {
      return [
        new Plugin({
          props: {
            handleDrop: (view, event) =>
              new PasteUploadDropHandler(
                view,
                onUploadHook,
                setMessage,
                skipPermissionWait,
              ).handle(event),
            handlePaste: (view, event) =>
              new PasteUploadPasteHandler(
                view,
                onUploadHook,
                setMessage,
                skipPermissionWait,
              ).handle(event),
          },
        }),
      ];
    },
  });
}
