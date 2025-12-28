import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { createGitHubClient } from "@/lib/lib/github-client";
import { cache } from "@/lib/lib/cache";
import { appendCommits } from "@/lib/lib/historical-data";
import { format, subDays } from "date-fns";
import type { Commit, AggregatedCommits } from "@/types/github";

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
    const since = searchParams.get("since");
    const until = searchParams.get("until");
    const groupBy = (searchParams.get("groupBy") ||
      "day") as "day" | "week" | "month";
    const refresh = searchParams.get("refresh") === "true";

    const cacheKey = `commits:${repoIds || "all"}:${since || "90d"}:${until || "now"}:${groupBy}`;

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

    // Calculate date range
    const sinceDate = since ? new Date(since) : subDays(new Date(), 90);
    const untilDate = until ? new Date(until) : new Date();

    // Fetch commits for each repository
    const allCommits: Commit[] = [];

    for (const repo of repositories) {
      try {
        const commitsResponse = await octokit.repos.listCommits({
          owner: repo.owner.login,
          repo: repo.name,
          since: sinceDate.toISOString(),
          until: untilDate.toISOString(),
          per_page: 100,
        });

        const commits: Commit[] = commitsResponse.data.map((commit) => ({
          sha: commit.sha,
          repositoryId: repo.id,
          repositoryName: repo.full_name,
          message:
            commit.commit.message.length > 100
              ? commit.commit.message.substring(0, 100) + "..."
              : commit.commit.message,
          author: {
            name: commit.commit.author?.name || "Unknown",
            email: commit.commit.author?.email || "",
          },
          timestamp: commit.commit.author?.date || new Date().toISOString(),
          url: commit.html_url,
        }));

        allCommits.push(...commits);
      } catch (error) {
        console.error(`Error fetching commits for ${repo.full_name}:`, error);
        // Continue with other repos
      }
    }

    // Aggregate commits by period
    const aggregated = aggregateCommits(allCommits, groupBy);

    // Calculate summary
    const summary = {
      totalCommits: allCommits.length,
      mostActiveRepo:
        allCommits.length > 0
          ? findMostActiveRepo(allCommits)
          : "No commits",
      avgCommitsPerDay:
        allCommits.length > 0
          ? Math.round(
              allCommits.length /
                Math.max(
                  1,
                  Math.ceil(
                    (untilDate.getTime() - sinceDate.getTime()) /
                      (1000 * 60 * 60 * 24)
                  )
                )
            )
          : 0,
    };

    // Get rate limit info
    const rateLimit = await octokit.rateLimit.get();

    const response = {
      data: allCommits,
      aggregated,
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

    // Save to historical data (append commits for each repository)
    if (session.user?.id) {
      const commitsByRepo: Record<number, Commit[]> = {};
      for (const commit of allCommits) {
        if (!commitsByRepo[commit.repositoryId]) {
          commitsByRepo[commit.repositoryId] = [];
        }
        commitsByRepo[commit.repositoryId].push(commit);
      }

      // Append commits for each repository
      for (const [repoId, commits] of Object.entries(commitsByRepo)) {
        try {
          await appendCommits(
            session.user.id,
            parseInt(repoId),
            commits.map((c) => ({
              sha: c.sha,
              timestamp: c.timestamp,
              message: c.message,
              repositoryId: c.repositoryId,
              repositoryName: c.repositoryName,
              author: c.author,
              url: c.url,
            }))
          );
        } catch (error) {
          console.error(`Failed to save commits for repo ${repoId}:`, error);
          // Continue with other repos
        }
      }
    }

    return NextResponse.json(response);
  } catch (error: unknown) {
    console.error("Error in /api/github/commits:", error);

    const err = error as { status?: number; message?: string; response?: { headers?: { "x-ratelimit-reset"?: string } } };

    if (err.status === 403 && err.message?.includes("rate limit")) {
      // Try to return cached data if available
      const cacheKey = `commits:all:90d:now:day`;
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
        message: "Failed to fetch commits from GitHub",
        details: err.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}

function aggregateCommits(
  commits: Commit[],
  groupBy: "day" | "week" | "month"
): AggregatedCommits[] {
  const grouped: Record<string, number> = {};

  for (const commit of commits) {
    const date = new Date(commit.timestamp);
    let period: string;

    switch (groupBy) {
      case "day":
        period = format(date, "yyyy-MM-dd");
        break;
      case "week":
        period = format(date, "yyyy-'W'II");
        break;
      case "month":
        period = format(date, "yyyy-MM");
        break;
    }

    grouped[period] = (grouped[period] || 0) + 1;
  }

  return Object.entries(grouped)
    .map(([period, count]) => ({
      period,
      repositoryId: null,
      count,
    }))
    .sort((a, b) => a.period.localeCompare(b.period));
}

function findMostActiveRepo(commits: Commit[]): string {
  const repoCounts: Record<string, number> = {};

  for (const commit of commits) {
    repoCounts[commit.repositoryName] =
      (repoCounts[commit.repositoryName] || 0) + 1;
  }

  let maxCount = 0;
  let mostActive = "";

  for (const [repo, count] of Object.entries(repoCounts)) {
    if (count > maxCount) {
      maxCount = count;
      mostActive = repo;
    }
  }

  return mostActive;
}
