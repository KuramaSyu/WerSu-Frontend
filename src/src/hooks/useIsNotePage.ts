import { useLocation } from "react-router-dom";

/**
 * Path patterns that match a note route, private or public.
 *
 * Kept in one place so the top-bar and the floating note chrome agree
 * on which pages replace the regular chrome.
 */
const NOTES_PATH_PATTERN = /^\/(?:public\/)?n\/[^/]+$/;

/** True when the current route is a note page (private or public). */
export function useIsNotePage(): boolean {
  const { pathname } = useLocation();
  return NOTES_PATH_PATTERN.test(pathname);
}
