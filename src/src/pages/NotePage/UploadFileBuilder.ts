import type { Editor } from "@tiptap/core";
import { SnackbarUpdateImpl } from "../../zustand/InfoStore";
import type { IAttachmentApi } from "../../api/AttachmentApi";
import type { AttachmentMetadata } from "../../api/models/attachment";
import { Note } from "../../api/models/search";
import { queryClient } from "../../api/queryClient";
import type { AttachmentMetadataList } from "../../api/queries/useAttachmentQueries";
import { AttachmentLinkBuilder } from "../../api/utils/AttachmentLInkBuilder";

/**
 * Writes a freshly linked attachment into the note and attachment caches so
 * the Attachments panel updates immediately, without waiting for the next
 * note refetch/save round-trip.
 */
function addAttachmentToCaches(
  noteId: string,
  attachment: AttachmentMetadata,
): void {
  queryClient.setQueryData<AttachmentMetadataList>(
    ["attachments", noteId],
    (old) => {
      const existing = old ?? [];
      const index = existing.findIndex((entry) => entry?.key === attachment.key);
      if (index >= 0) {
        return existing.map((entry, i) =>
          i === index ? attachment : entry,
        );
      }
      return [...existing, attachment];
    },
  );

  const addKey = (old: Note | undefined): Note | undefined => {
    if (!old) return old;
    const ids = old.attachment_ids ?? [];
    if (ids.includes(attachment.key)) return old;
    return new Note({ ...old, attachment_ids: [...ids, attachment.key] });
  };

  queryClient.setQueryData<Note>(["notes", noteId], addKey);
  queryClient.setQueryData<Note>(["notes", noteId, "raw"], addKey);
}

class UploadFileBuilder {
  private editor: Editor | null = null;
  private file: File | null = null;
  private setErrorMessageMethod: (message: SnackbarUpdateImpl) => void;
  private attachmentsApi: IAttachmentApi;
  private note_id: string | null = null;
  private onUploadSuccess: ((attachment: AttachmentMetadata) => void) | null =
    null;

  /**method which takes the link as input and injects this link into any editor */
  private insertIntoEditorFunc: ((text: string) => void) | null = null;

  constructor(
    attachmentsApi: IAttachmentApi,
    setErrorMessageMethod: (message: SnackbarUpdateImpl) => void,
  ) {
    this.setErrorMessageMethod = setErrorMessageMethod;
    this.attachmentsApi = attachmentsApi;
  }

  setFile(file: File) {
    this.file = file;
    return this;
  }

  /**
   * builder function to put the image into the editor
   * @param insertAtCurrentPosition function, which takes in a string (the image link) and inserts it into the editor, whichever editor is used (tiptap/textbox)
   * @returns
   */
  insertIntoEditor(insertAtCurrentPosition: (text: string) => void) {
    this.insertIntoEditorFunc = insertAtCurrentPosition;
    return this;
  }

  linkToNote(note_id: string) {
    this.note_id = note_id;
    return this;
  }

  insertOnUploadSuccessHook(
    onUploadSuccess: (attachment: AttachmentMetadata) => void,
  ) {
    this.onUploadSuccess = onUploadSuccess;
    return this;
  }

  /**
   * final method of the builder
   * @returns the attachment key of the uploaded file, or null if upload failed
   */
  async upload(): Promise<string | null> {
    let attachment_key: string | null = null;

    if (!this.file) {
      this.setErrorMessageMethod(
        new SnackbarUpdateImpl("No file provided", "error"),
      );
      return attachment_key;
    }
    try {
      // upload attachment and get metadata with key

      const attachmentResponse = await this.attachmentsApi.createAttachment(
        this.file,
      );
      if (!attachmentResponse) {
        this.setErrorMessageMethod(
          new SnackbarUpdateImpl("Failed to create attachment", "error"),
        );
        return attachment_key;
      }
      attachment_key = attachmentResponse.key;

      // if a note_id was provided, then link note with attachment
      if (this.note_id) {
        const linkResponse = await this.attachmentsApi.linkAttachment({
          attachment_key: attachmentResponse.key,
          note_id: this.note_id,
        });
        if (!linkResponse) {
          this.setErrorMessageMethod(
            new SnackbarUpdateImpl(
              "Failed to create link between attachment and note",
              "error",
            ),
          );
          return attachment_key;
        }

        // The link exists now, so patch both caches (note.attachment_ids +
        // per-note attachment metadata). Invalidating here would refetch with
        // the old attachment_ids closure and race the note update.
        addAttachmentToCaches(this.note_id, attachmentResponse);
      }

      // run editor insert hook
      if (this.insertIntoEditorFunc) {
        this.insertIntoEditorFunc(
          new AttachmentLinkBuilder(this.attachmentsApi)
            .setWidth(720)
            .getLink(attachment_key),
        );
      }

      // run upload success hook
      if (this.onUploadSuccess) {
        this.onUploadSuccess(attachmentResponse);
      }
    } catch {
      this.setErrorMessageMethod(
        new SnackbarUpdateImpl("Failed to upload file", "error"),
      );
    }
    return attachment_key;
  }
}
export default UploadFileBuilder;
