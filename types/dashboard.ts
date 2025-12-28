/**
 * Dashboard-specific entity types
 * Based on data-model.md
 */

import type { RateLimitInfo } from "./github";

export interface TileConfig {
  id: string; // Unique tile identifier (e.g., "security-advisories")
  type: "security" | "dependabot" | "pull-requests" | "commits" | "workflows";
  title: string; // Display title
  icon: string; // Icon name from lucide-react
  color: string; // Tailwind color class
  size: "sm" | "md" | "lg"; // All fixed to 'md' in MVP
  refreshInterval: number; // Auto-refresh interval in seconds (default: 300)
  lastUpdated: Date | null; // Last data fetch timestamp
}

export interface DashboardLayout {
  userId: string;
  tileOrder: string[]; // Array of tile IDs in display order
  hiddenTiles: string[]; // Array of tile IDs user has hidden (future feature)
  lastModified: string; // ISO 8601
  version: number; // Schema version for migrations
}

/**
 * API response metadata
 */
export interface ApiMetadata {
  totalCount?: number;
  lastUpdated: string; // ISO 8601
  rateLimit: RateLimitInfo;
}

/**
 * Cache entry metadata
 */
export interface CacheEntry<T> {
  data: T;
  timestamp: number; // Unix timestamp (ms)
  ttl: number; // Time to live in milliseconds
}

/**
 * Historical data storage structure
 */
export interface HistoricalData {
  userId: string;
  repositories: {
    [repoId: number]: {
      commits: Array<{
        sha: string;
        timestamp: string;
        message: string;
      }>;
      pullRequests: Array<{
        id: number;
        number: number;
        state: string;
        createdAt: string;
        mergedAt: string | null;
      }>;
      workflows: Array<{
        id: number;
        workflowName: string;
        conclusion: string | null;
        startedAt: string;
        duration: number | null;
      }>;
    };
  };
  lastUpdated: string; // ISO 8601
}

/**
 * Tile data loading states
 */
export type TileLoadingState = "idle" | "loading" | "success" | "error";

export interface TileState<T> {
  state: TileLoadingState;
  data: T | null;
  error: string | null;
  lastUpdated: Date | null;
}
