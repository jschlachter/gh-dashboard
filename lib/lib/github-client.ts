/**
 * GitHub API client wrapper using Octokit
 * Implements rate limit handling and error management
 */

import { Octokit } from "@octokit/rest";
import type { RateLimitInfo } from "@/types/github";

/**
 * Create an Octokit instance with authentication
 */
export function createGitHubClient(accessToken: string): Octokit {
  return new Octokit({
    auth: accessToken,
    userAgent: "github-dashboard/1.0.0",
  });
}

/**
 * Get current rate limit status from GitHub API
 */
export async function getRateLimit(
  octokit: Octokit
): Promise<RateLimitInfo> {
  try {
    const { data } = await octokit.rateLimit.get();
    const core = data.resources.core;

    return {
      limit: core.limit,
      remaining: core.remaining,
      reset: new Date(core.reset * 1000).toISOString(),
      used: core.used,
    };
  } catch (error) {
    console.error("Failed to fetch rate limit:", error);
    throw new GitHubAPIError("Failed to fetch rate limit", error);
  }
}

/**
 * Check if rate limit is exceeded
 * Returns true if remaining requests < threshold
 */
export function isRateLimitLow(
  rateLimit: RateLimitInfo,
  threshold: number = 100
): boolean {
  return rateLimit.remaining < threshold;
}

/**
 * Check if rate limit is completely exhausted
 */
export function isRateLimitExceeded(rateLimit: RateLimitInfo): boolean {
  return rateLimit.remaining === 0;
}

/**
 * Get time until rate limit reset
 * Returns seconds until reset
 */
export function getTimeUntilReset(rateLimit: RateLimitInfo): number {
  const resetTime = new Date(rateLimit.reset).getTime();
  const now = Date.now();
  return Math.max(0, Math.ceil((resetTime - now) / 1000));
}

/**
 * Extract rate limit info from Octokit response headers
 */
export function extractRateLimitFromHeaders(headers: {
  "x-ratelimit-limit"?: string;
  "x-ratelimit-remaining"?: string;
  "x-ratelimit-reset"?: string;
  "x-ratelimit-used"?: string;
}): RateLimitInfo | null {
  if (
    !headers["x-ratelimit-limit"] ||
    !headers["x-ratelimit-remaining"] ||
    !headers["x-ratelimit-reset"]
  ) {
    return null;
  }

  const reset = parseInt(headers["x-ratelimit-reset"], 10);

  return {
    limit: parseInt(headers["x-ratelimit-limit"], 10),
    remaining: parseInt(headers["x-ratelimit-remaining"], 10),
    reset: new Date(reset * 1000).toISOString(),
    used: headers["x-ratelimit-used"]
      ? parseInt(headers["x-ratelimit-used"], 10)
      : 0,
  };
}

/**
 * Custom error class for GitHub API errors
 */
export class GitHubAPIError extends Error {
  public status?: number;
  public originalError?: unknown;

  constructor(message: string, originalError?: unknown) {
    super(message);
    this.name = "GitHubAPIError";
    this.originalError = originalError;

    // Extract status code if available
    if (
      originalError &&
      typeof originalError === "object" &&
      "status" in originalError
    ) {
      this.status = originalError.status as number;
    }
  }
}

/**
 * Handle GitHub API errors and provide user-friendly messages
 */
export function handleGitHubError(error: unknown): never {
  if (error instanceof GitHubAPIError) {
    throw error;
  }

  if (
    error &&
    typeof error === "object" &&
    "status" in error &&
    "message" in error
  ) {
    const status = error.status as number;
    const message = error.message as string;

    switch (status) {
      case 401:
        throw new GitHubAPIError(
          "Unauthorized: GitHub access token is invalid or expired",
          error
        );
      case 403:
        throw new GitHubAPIError(
          "Forbidden: Insufficient permissions or rate limit exceeded",
          error
        );
      case 404:
        throw new GitHubAPIError("Not found: Repository or resource does not exist", error);
      case 422:
        throw new GitHubAPIError(
          "Validation failed: Invalid request parameters",
          error
        );
      default:
        throw new GitHubAPIError(
          `GitHub API error (${status}): ${message}`,
          error
        );
    }
  }

  throw new GitHubAPIError("Unknown GitHub API error", error);
}

/**
 * Retry a GitHub API request with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: unknown;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry on 4xx errors (except 429 rate limit)
      if (
        error &&
        typeof error === "object" &&
        "status" in error &&
        typeof error.status === "number"
      ) {
        const status = error.status;
        if (status >= 400 && status < 500 && status !== 429) {
          throw error;
        }
      }

      // Wait with exponential backoff
      if (i < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, i);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}
