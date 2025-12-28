import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { createGitHubClient } from "@/lib/lib/github-client";
import { cache } from "@/lib/lib/cache";
import { appendPullRequests } from "@/lib/lib/historical-data";
import type { PullRequest, PullRequestSummary } from "@/types/github";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.accessToken) {
      return NextResponse.json(
        { error: "Unauthorized", message: "You must be logged in" },
        { status: 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const repoIds = searchParams.get("repoIds");
    const state = (searchParams.get("state") || "all") as "open" | "closed" | "all";
    const since = searchParams.get("since");
    const refresh = searchParams.get("refresh") === "true";

    const cacheKey = `pull-requests:${repoIds || "all"}:${state}:${since || "90d"}`;

    // Check cache
    if (!refresh) {
      const cached = cache.get(cacheKey);
      if (cached) {
        return NextResponse.json(cached);
      }
    }

    const octokit = createGitHubClient(session.accessToken);

    // Get repositories
    const reposResponse = await octokit.repos.listForAuthenticatedUser({
      per_page: 100,
      sort: "updated",
    });

    let repositories = reposResponse.data;
    if (repoIds) {
      const ids = repoIds.split(",").map((id) => parseInt(id));
      repositories = repositories.filter((repo: { id: number }) => ids.includes(repo.id));
    }

    // Calculate since date (default: 90 days ago)
    const sinceDate = since 
      ? new Date(since) 
      : new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    // Fetch pull requests for each repository
    const allPullRequests: PullRequest[] = [];

    for (const repo of repositories) {
      try {
        // Fetch open PRs
        if (state === "open" || state === "all") {
          const openPRsResponse = await octokit.pulls.list({
            owner: repo.owner.login,
            repo: repo.name,
            state: "open",
            per_page: 100,
          });

          const openPRs: PullRequest[] = openPRsResponse.data.map((pr) => ({
            id: pr.id,
            number: pr.number,
            repositoryId: repo.id,
            repositoryName: repo.full_name,
            title: pr.title,
            author: {
              login: pr.user?.login || "unknown",
              avatarUrl: pr.user?.avatar_url || "",
            },
            state: "open" as const,
            merged: false,
            draft: pr.draft || false,
            createdAt: pr.created_at,
            updatedAt: pr.updated_at,
            mergedAt: null,
            closedAt: null,
            reviewDecision: pr.requested_reviewers?.length ? "review_required" : null,
            commentsCount: 0,
            url: pr.html_url,
          }));

          allPullRequests.push(...openPRs);
        }

        // Fetch closed PRs (since the specified date)
        if (state === "closed" || state === "all") {
          const closedPRsResponse = await octokit.pulls.list({
            owner: repo.owner.login,
            repo: repo.name,
            state: "closed",
            per_page: 100,
            sort: "updated",
            direction: "desc",
          });

          const closedPRs: PullRequest[] = closedPRsResponse.data
            .filter((pr) => new Date(pr.closed_at || "") >= sinceDate)
            .map((pr) => ({
              id: pr.id,
              number: pr.number,
              repositoryId: repo.id,
              repositoryName: repo.full_name,
              title: pr.title,
              author: {
                login: pr.user?.login || "unknown",
                avatarUrl: pr.user?.avatar_url || "",
              },
              state: "closed" as const,
              merged: pr.merged_at !== null,
              draft: pr.draft || false,
              createdAt: pr.created_at,
              updatedAt: pr.updated_at,
              mergedAt: pr.merged_at,
              closedAt: pr.closed_at,
              reviewDecision: null,
              commentsCount: 0,
              url: pr.html_url,
            }));

          allPullRequests.push(...closedPRs);
        }
      } catch (error) {
        console.error(`Error fetching PRs for ${repo.full_name}:`, error);
        // Continue with other repos
      }
    }

    // Calculate summary statistics
    const summary = calculatePRSummary(allPullRequests);

    // Get rate limit info
    const rateLimit = await octokit.rateLimit.get();

    const response = {
      data: allPullRequests,
      summary,
      metadata: {
        lastUpdated: new Date().toISOString(),
        rateLimit: {
          limit: rateLimit.data.rate.limit,
          remaining: rateLimit.data.rate.remaining,
          reset: new Date(rateLimit.data.rate.reset * 1000).toISOString(),
          used: rateLimit.data.rate.used,
        },
      },
    };

    // Cache response
    cache.set(cacheKey, response);

    // Save to historical data
    if (session.user?.id) {
      const prsByRepo: Record<number, PullRequest[]> = {};
      for (const pr of allPullRequests) {
        if (!prsByRepo[pr.repositoryId]) {
          prsByRepo[pr.repositoryId] = [];
        }
        prsByRepo[pr.repositoryId].push(pr);
      }

      // Append PRs for each repository
      for (const [repoId, prs] of Object.entries(prsByRepo)) {
        try {
          await appendPullRequests(session.user.id, parseInt(repoId), prs);
        } catch (error) {
          console.error(`Failed to save PRs for repo ${repoId}:`, error);
          // Continue with other repos
        }
      }
    }

    return NextResponse.json(response);
  } catch (error: unknown) {
    console.error("Error in /api/github/pull-requests:", error);

    const err = error as { status?: number; message?: string; response?: { headers?: { "x-ratelimit-reset"?: string } } };

    if (err.status === 403 && err.message?.includes("rate limit")) {
      // Try to return cached data if available
      const cacheKey = `pull-requests:all:all:90d`;
      const cached = cache.get(cacheKey);
      if (cached) {
        return NextResponse.json(cached, {
          status: 429,
          headers: {
            "X-Cache-Status": "STALE",
          },
        });
      }

      return NextResponse.json(
        {
          error: "RateLimitExceeded",
          message: "GitHub API rate limit exceeded",
          resetAt: err.response?.headers?.["x-ratelimit-reset"]
            ? new Date(
                parseInt(err.response.headers["x-ratelimit-reset"]) * 1000
              ).toISOString()
            : null,
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      {
        error: "GitHubAPIError",
        message: "Failed to fetch pull requests from GitHub",
        details: err.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}

function calculatePRSummary(pullRequests: PullRequest[]): PullRequestSummary {
  const openPRs = pullRequests.filter((pr) => pr.state === "open");
  const closedPRs = pullRequests.filter((pr) => pr.state === "closed");
  const mergedPRs = closedPRs.filter((pr) => pr.merged);

  // Calculate average time to merge (in seconds)
  let avgTimeToMerge = 0;
  if (mergedPRs.length > 0) {
    const totalTime = mergedPRs.reduce((sum, pr) => {
      const created = new Date(pr.createdAt).getTime();
      const merged = new Date(pr.mergedAt!).getTime();
      return sum + (merged - created);
    }, 0);
    avgTimeToMerge = Math.round(totalTime / mergedPRs.length / 1000); // Convert to seconds
  }

  // Calculate merge rate (percentage)
  const mergeRate = closedPRs.length > 0
    ? Math.round((mergedPRs.length / closedPRs.length) * 100)
    : 0;

  return {
    openCount: openPRs.length,
    mergedCount: mergedPRs.length,
    closedCount: closedPRs.length,
    avgTimeToMerge,
    mergeRate,
  };
}
