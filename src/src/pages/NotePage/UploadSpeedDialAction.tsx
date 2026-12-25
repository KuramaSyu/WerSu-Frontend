import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import { useState } from "react";
import { AttachmentApi } from "../../api/AttachmentApi";
import type { AttachmentMetadata } from "../../api/models/attachment";
import type { Editor } from "@tiptap/core";
import useInfoStore from "../../zustand/InfoStore";
import UploadFileBuilder from "./UploadFileBuilder";
import { FileDropZone } from "./InputDialog/FileDropZone";

export interface ImageUploadProps {
  // external function, which inserts the given text at the current position
  insertAtCurrentPosition: (text: string) => void;
  directoryId: string;
  noteId: string;
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  onUploadSuccess?: (attachment: AttachmentMetadata) => void;
  editor?: Editor;
}
export default function UploadFileDialog({
  insertAtCurrentPosition,
  noteId,
  dialogOpen,
  setDialogOpen,
  onUploadSuccess,
  editor,
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const { setMessage } = useInfoStore();

  // modal state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  /**
   * Uploads the provided file to the server, links it to the current note, and
   * inserts an image block or attachment link into the editor at the current
   * focus position.
   * @param file the file to upload
   */
  const uploadFile = async (file: File) => {
    try {
      setUploading(true);

      // if editor is given, wrap the insertAtCurrentPosition
      // with the insert function used for pasting (where you will first see
      // <-- uploading attachment... --> and then the file will be inserted after upload)
      if (editor) {
        editor.chain().focus().uploadAttachment(file).run();
      } else {
        // upload with builder
        const uploadBuilder = new UploadFileBuilder(
          new AttachmentApi(),
          setMessage,
        )
          .insertIntoEditor(insertAtCurrentPosition)
          .linkToNote(noteId)
          .setFile(file)
          .insertOnUploadSuccessHook(onUploadSuccess ?? (() => {}));
        await uploadBuilder.upload();
      }

      // close dialog and reset state
      setSelectedFile(null);
    } finally {
      setDialogOpen(false);
      setUploading(false);
    }
  };

  return (
    <Dialog
      open={dialogOpen}
      onClose={() => setDialogOpen(false)}
      maxWidth="sm"
      fullWidth
      slotProps={{
        backdrop: {
          sx: {
            backdropFilter: "blur(6px)",
            backgroundColor: "rgba(0, 0, 0, 0.5)",
          },
        },
        paper: {
          sx: {
            borderRadius: 4,
            border: "1px solid",
            borderColor: "divider",
            backgroundImage: "none",
            boxShadow: 12,
            overflow: "hidden",
          },
        },
      }}
    >
      <DialogTitle sx={{ px: 2.5, py: 2 }}>Upload file</DialogTitle>

      <DialogContent sx={{ px: 2.5, py: 2.5 }}>
        <FileDropZone
          selected={selectedFile}
          onSelect={setSelectedFile}
          dropText="Drag a file here"
          dropHint="or click to browse — images, documents, archives, and more"
        />
      </DialogContent>

      <DialogActions sx={{ px: 2.5, py: 1.75 }}>
        <Button onClick={() => setDialogOpen(false)} disabled={uploading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!selectedFile || uploading}
          onClick={() => {
            if (selectedFile) {
              void uploadFile(selectedFile);
            }
          }}
        >
          Upload
        </Button>
      </DialogActions>
    </Dialog>
  );
}
