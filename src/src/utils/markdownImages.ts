// Markdown image normalization helpers.
//
// Older content (and some external markdown sources) can wrap an image in
// a link whose target is the image itself:
//
//   [![](/api/attachments/image?...)](/api/attachments/image?...)
//
// The editor stores images as block nodes and cannot keep that outer link
// mark, so restoring such content would leave the source buffer with the
// link-wrapped shape even though the rich editor renders a plain image.
// Canonicalize it to `![alt](src)` on load/restore so source mode and the
// next save both keep the plain image form.

const LINKED_IMAGE_PATTERN =
  /\[!\[([^\]]*)\]\(([^)\n]+)\)\]\(([^)\n]+)\)/g;

/**
 * Replaces link-wrapped markdown images (`[![alt](src)](href)`) with
 * plain images (`![alt](src)`). Other markdown is left untouched.
 */
export function unwrapLinkedImages(markdown: string): string {
  if (!markdown) {
    return markdown;
  }
  return markdown.replace(LINKED_IMAGE_PATTERN, "![$1]($2)");
}
