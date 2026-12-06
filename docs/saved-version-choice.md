# Saved-vs-live version prompt

**Wanted behaviour.** The saved note and the live/offline/draft variant are
intentionally separate. But when the saved version is newer than the local
variant, entering edit mode must not silently continue on the stale base.
The user gets a modal to pick which version to edit.

## When the modal shows

All must hold:

1. The user enters **edit mode** (never in read mode).
2. A note and editor are loaded, and no prompt is already open.
3. The user has not already decided for this saved version.
4. After a ~600 ms hydration settle, the note is still active.
5. The saved timestamp is known (latest version `created_at` or note
   `updated_at`).
6. The local timestamp is known (draft `updatedAt` or offline
   `lastLocalEditAt`). No local edits → no prompt.
7. Saved is **strictly newer** than the local timestamp.
8. The texts differ (ignoring CRLF and trailing whitespace).

In short: *there are local unsaved/offline edits, a newer saved version
landed after them, and the content actually differs.*

## Behaviour

- Modal shows both timestamps and character counts (date + size are enough
  to decide). The line diff is collapsed behind "Show changes".
- **Edit last saved version** → loads the saved title/content, clears the
  draft, and resets offline conflict tracking.
- **Keep current live/offline version** → continues with the loaded variant.
- The decision is remembered per saved version; switching read/write again
  does not re-prompt until an even newer saved version appears.

Source: `src/pages/NotePage/SavedVersionChoiceController.tsx`,
`src/utils/savedVersionChoice.ts`, `src/components/SavedVersionChoiceModal.tsx`.
