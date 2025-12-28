/**
 * GitHub entity types for the dashboard
 * Based on data-model.md and GitHub REST API responses
 */

export interface Repository {
  id: number;
  name: string;
  fullName: string;
  owner: {
    login: string;
    avatarUrl: string;
  };
  description: string | null;
  isPrivate: boolean;
  url: string;
  pushedAt: string; // ISO 8601
  hasSecurityAdvisories: boolean;
  dependabotAlertsCount: number;
}

export interface SecurityAdvisory {
  id: string;
  repositoryId: number;
  repositoryName: string;
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  description: string;
  cve: string | null;
  affectedPackage: string;
  patchedVersion: string | null;
  publishedAt: string; // ISO 8601
  url: string;
  status: "open" | "dismissed" | "fixed";
}

export interface DependabotAlert {
  id: number;
  repositoryId: number;
  repositoryName: string;
  severity: "critical" | "high" | "medium" | "low";
  package: string;
  vulnerableVersionRange: string;
  fixedVersion: string | null;
  manifestPath: string;
  createdAt: string; // ISO 8601
  dismissedAt: string | null;
  dismissReason: string | null;
  url: string;
  state: "open" | "dismissed" | "fixed";
}

export interface PullRequest {
  id: number;
  number: number;
  repositoryId: number;
  repositoryName: string;
  title: string;
  author: {
    login: string;
    avatarUrl: string;
  };
  state: "open" | "closed";
  merged: boolean;
  draft: boolean;
  createdAt: string; // ISO 8601
  updatedAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  reviewDecision: "approved" | "changes_requested" | "review_required" | null;
  commentsCount: number;
  url: string;
}

export interface Commit {
  sha: string;
  repositoryId: number;
  repositoryName: string;
  message: string; // Truncated to 100 chars
  author: {
    name: string;
    email: string;
  };
  timestamp: string; // ISO 8601
  url: string;
}

export interface WorkflowRun {
  id: number;
  repositoryId: number;
  repositoryName: string;
  workflowName: string;
  event: string;
  status: "queued" | "in_progress" | "completed";
  conclusion: "success" | "failure" | "cancelled" | "skipped" | null;
  startedAt: string; // ISO 8601
  completedAt: string | null;
  duration: number | null; // Seconds
  url: string;
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: string; // ISO 8601
  used: number;
}

/**
 * Aggregated data types for visualizations
 */

export interface AggregatedCommits {
  period: string; // 'YYYY-MM-DD' (day), 'YYYY-Www' (week), 'YYYY-MM' (month)
  repositoryId: number | null; // null = all repos
  count: number;
}

export interface AggregatedWorkflows {
  period: string;
  repositoryId: number | null;
  success: number;
  failure: number;
  cancelled: number;
  total: number;
}

/**
 * Summary types for tile display
 */

export interface SecuritySummary {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export interface PullRequestSummary {
  openCount: number;
  mergedCount: number;
  closedCount: number;
  avgTimeToMerge: number; // Seconds
  mergeRate: number; // Percentage (0-100)
}

export interface CommitSummary {
  totalCommits: number;
  mostActiveRepo: string;
  avgCommitsPerDay: number;
}

export interface WorkflowSummary {
  totalRuns: number;
  successRate: number; // Percentage (0-100)
  failureCount: number;
  avgDuration: number; // Seconds
}
