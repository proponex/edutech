export interface NotificationReadState {
  readAt?: string | null;
  readIds?: string[];
}

/**
 * Normalizes whitespace and clips notification copy cleanly at `maxLen`.
 */
export function clipNotificationText(text: string, maxLen = 140): string {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}

/**
 * Resolves whether a derived or direct notification has been read by the user.
 */
export function isNotificationRead(
  id: string,
  createdAt: string,
  explicitRead: boolean,
  readAtMs: number | null,
  readIdsSet: Set<string>
): boolean {
  if (explicitRead || readIdsSet.has(id)) {
    return true;
  }
  if (readAtMs !== null) {
    const ts = new Date(createdAt).getTime();
    if (!Number.isNaN(ts) && ts <= readAtMs) {
      return true;
    }
  }
  return false;
}

/**
 * Extracts read timestamp and individually-read notification IDs from user metadata.
 */
export function extractReadStateFromMetadata(
  metadata: Record<string, unknown> | undefined | null,
  prefix: string
): NotificationReadState {
  const safeMeta = metadata || {};
  const readAtKey = `${prefix}_read_at`;
  const readIdsKey = `${prefix}_read_ids`;

  const readAt = typeof safeMeta[readAtKey] === 'string' ? (safeMeta[readAtKey] as string) : null;
  const rawIds = safeMeta[readIdsKey];
  const readIds = Array.isArray(rawIds)
    ? rawIds.filter((value): value is string => typeof value === 'string')
    : [];

  return { readAt, readIds };
}

/**
 * Slices sorted notification arrays cleanly with bounded page numbers.
 */
export function paginateNotificationItems<T>(items: T[], rawPage = 1, rawLimit = 10) {
  const page = Math.max(1, rawPage || 1);
  const limit = Math.max(1, Math.min(50, rawLimit || 10));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * limit;

  return {
    notifications: items.slice(startIndex, startIndex + limit),
    page: safePage,
    limit,
    total,
    totalPages,
  };
}

/**
 * Formats ISO notification timestamps into concise relative labels using a stable reference timestamp.
 */
export function formatRelativeNotificationTime(
  isoString: string,
  referenceNowMs: number
): string {
  try {
    const past = new Date(isoString).getTime();
    if (Number.isNaN(past)) return 'Recently';
    if (!referenceNowMs) {
      return new Date(isoString).toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
      });
    }
    const diffMs = Math.max(0, referenceNowMs - past);
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;

    return new Date(isoString).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}
