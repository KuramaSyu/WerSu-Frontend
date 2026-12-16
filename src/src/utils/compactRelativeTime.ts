/**
 * Formats a timestamp as a compact relative age without filler words:
 * `1min`, `5min`, `2h`, `3d`, `2w`, `4mo`, `1y`.
 *
 * Anything under a minute is clamped to `1min` so callers can show a
 * stable clock badge instead of a seconds counter. Invalid dates return
 * an empty string.
 */
export function formatCompactRelativeTime(
  value: string | number | Date,
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const diffSeconds = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 1000),
  );

  if (diffSeconds < 60) {
    return "1min";
  }

  const minutes = Math.floor(diffSeconds / 60);
  if (minutes < 60) {
    return `${minutes}min`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h`;
  }

  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days}d`;
  }

  if (days < 30) {
    return `${Math.floor(days / 7)}w`;
  }

  if (days < 365) {
    return `${Math.floor(days / 30)}mo`;
  }

  return `${Math.floor(days / 365)}y`;
}
