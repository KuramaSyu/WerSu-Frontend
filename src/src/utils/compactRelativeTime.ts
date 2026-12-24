export type RelativeTimeFormat = "compact" | "full";

function pluralize(amount: number, unit: string): string {
  return `${amount} ${unit}${amount === 1 ? "" : "s"}`;
}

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
  return formatRelativeTime(value, "compact");
}

/**
 * Formats a timestamp as a full relative age without filler words:
 * `1 minute`, `5 minutes`, `2 hours`, `1 day`, `2 weeks`, `4 months`, `1 year`.
 *
 * Anything under a minute is clamped to `1 minute`. Invalid dates return
 * an empty string.
 */
export function formatFullRelativeTime(
  value: string | number | Date,
): string {
  return formatRelativeTime(value, "full");
}

export function formatRelativeTime(
  value: string | number | Date,
  format: RelativeTimeFormat,
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const diffSeconds = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 1000),
  );

  if (format === "full") {
    if (diffSeconds < 60) {
      return "1 minute";
    }

    const minutes = Math.floor(diffSeconds / 60);
    if (minutes < 60) {
      return pluralize(minutes, "minute");
    }

    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
      return pluralize(hours, "hour");
    }

    const days = Math.floor(hours / 24);
    if (days < 7) {
      return pluralize(days, "day");
    }

    if (days < 30) {
      return pluralize(Math.floor(days / 7), "week");
    }

    if (days < 365) {
      return pluralize(Math.floor(days / 30), "month");
    }

    return pluralize(Math.floor(days / 365), "year");
  }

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
