import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";

export interface PlaceholderLocation {
  node: ProseMirrorNode | null;
  pos: number | null;
}

/** Helpers for the ephemeral placeholder node shown while a file uploads. */
export class AttachmentPlaceholder {
  static findNodeById(doc: ProseMirrorNode, id: string): PlaceholderLocation | null {
    let result: PlaceholderLocation | null = null;
    doc.descendants((node, pos) => {
      if (node.attrs.id === id) {
        result = { node, pos };
        return false; // stop iteration
      }
    });
    return result;
  }

  static insert(
    view: EditorView,
    uploadID: string,
    fileName: string,
    dropPos: number | null,
  ): void {
    const placeHolder = view.state.schema.nodes.uploadAttachment.create({
      id: uploadID,
      fileName,
    });
    view.dispatch(
      dropPos != null
        ? view.state.tr.insert(dropPos, placeHolder)
        : view.state.tr.replaceSelectionWith(placeHolder),
    );
  }

  static replace(
    view: EditorView,
    uploadID: string,
    attachmentNode: ProseMirrorNode,
  ): boolean {
    const placeholderNode = AttachmentPlaceholder.findNodeById(
      view.state.doc,
      uploadID,
    );
    if (!placeholderNode) {
      console.error("Placeholder node not found");
      return false;
    }
    const tr = view.state.tr.replaceWith(
      placeholderNode.pos!,
      placeholderNode.pos! + placeholderNode.node!.nodeSize,
      attachmentNode,
    );
    view.dispatch(tr);
    return true;
  }
}
