/**
 * Time formatting utilities
 * Implements T091 (last updated timestamps with relative time)
 */

/**
 * Format a timestamp as relative time (e.g., "2 minutes ago")
 * Falls back to absolute time if > 24 hours ago
 */
export function formatRelativeTime(date: Date | string): string {
  const now = new Date();
  const then = typeof date === 'string' ? new Date(date) : date;
  const diffMs = now.getTime() - then.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 10) {
    return 'just now';
  } else if (diffSeconds < 60) {
    return `${diffSeconds} second${diffSeconds !== 1 ? 's' : ''} ago`;
  } else if (diffMinutes < 60) {
    return `${diffMinutes} minute${diffMinutes !== 1 ? 's' : ''} ago`;
  } else if (diffHours < 24) {
    return `${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`;
  } else if (diffDays < 7) {
    return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
  } else {
    // Fall back to absolute time for older dates
    return then.toLocaleDateString() + ' ' + then.toLocaleTimeString();
  }
}

/**
 * Format a timestamp as "Last updated: X ago"
 */
export function formatLastUpdated(date: Date | string | null | undefined): string {
  if (!date) {
    return '';
  }
  return `Last updated: ${formatRelativeTime(date)}`;
}
