import { createContext, useContext } from "react";
import type { OpenDialog } from "./types";

export const DialogContext = createContext<OpenDialog>(() =>
  Promise.resolve(null),
);

/**
 * Imperatively open a prompt dialog and await the user's response.
 *
 * @example
 * ```ts
 * const prompt = useDialog();
 * const name = await prompt({ title: "Enter your name" });
 * if (name === null) return; // user cancelled
 * ```
 *
 * @example
 * ```ts
 * // file upload (any file type when `accept` is omitted)
 * const file = await prompt({
 *   title: "Upload file",
 *   mode: "file",
 * });
 * if (file instanceof File) { ... }
 * ```
 */
export const useDialog = (): OpenDialog => useContext(DialogContext);
