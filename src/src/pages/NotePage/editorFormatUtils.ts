// Pure helpers shared by NoteEditorCore. Kept MUI-free so tests can
// import this without dragging the rest of the editor's dep graph.

/**
 * Whether the read-mode seed may replace the editor with the saved note
 * markdown.
 *
 * The source buffer is the latest markdown the editor knows about,
 * including view-mode task ticks and collab-seeded content. While an
 * autosave for such a change is still in flight, the TanStack note still
 * holds the pre-change markdown; seeding it would roll the editor back
 * and drop the pending tick. An empty buffer means nothing has been
 * loaded yet, so the seed must run.
 */
export function shouldSeedFromSavedNote(
  savedMarkdown: string,
  sourceMarkdown: string,
): boolean {
  return !sourceMarkdown || sourceMarkdown === savedMarkdown;
}

// Builds the insertion block for an image based on the current
// editor mode: rich gets an HTML img, source gets a markdown link.
export function imageLinkToBlock(
  imageLink: string,
  editorMode: "rich" | "source",
): string {
  if (editorMode === "rich") {
    return `<img src="${imageLink}" />`;
  } else {
    return `![image](${imageLink})`;
  }
}
