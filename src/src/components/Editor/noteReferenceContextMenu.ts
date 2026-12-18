import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

/**
 * Where the "Copy section reference" action should point when the
 * right-click lands inside rendered note-reference content (or on the
 * reference chip). Without this, the menu always uses the active note
 * id and the outer editor document, which produces a self-reference
 * when the user is looking at a referenced note's embedded content.
 */
export interface NoteReferenceMenuSource {
  noteId: string;
  /** Explicit section slug (used by a reference chip). */
  section?: string;
  /** Document to resolve a heading slug from (embedded content). */
  doc?: ProseMirrorNode;
  /** Position inside `doc` to resolve the heading slug at. */
  pos?: number;
}

export type NoteReferenceMenuResolver = (
  event: MouseEvent,
) => NoteReferenceMenuSource | null;

const resolvers = new WeakMap<Element, NoteReferenceMenuResolver>();

/** Register a resolver for a DOM subtree. Returns an unregister function. */
export function registerNoteReferenceMenuResolver(
  element: Element,
  resolver: NoteReferenceMenuResolver,
): () => void {
  resolvers.set(element, resolver);
  return () => {
    if (resolvers.get(element) === resolver) {
      resolvers.delete(element);
    }
  };
}

/**
 * Walk up from the event target to the nearest registered note-reference
 * subtree and ask it for the reference source. Nearest wins so embedded
 * content overrides its enclosing chip wrapper.
 */
export function resolveNoteReferenceMenuSource(
  event: MouseEvent,
): NoteReferenceMenuSource | null {
  const target = event.target;
  let element: Element | null =
    target instanceof Element
      ? target
      : target && "parentElement" in target
        ? (target as Node).parentElement
        : null;

  while (element) {
    const resolver = resolvers.get(element);
    if (resolver) {
      const source = resolver(event);
      if (source) return source;
    }
    element = element.parentElement;
  }
  return null;
}
