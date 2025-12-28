import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/api/auth/[...nextauth]/route';
import { createGitHubClient } from '@/lib/lib/github-client';
import { cache } from '@/lib/lib/cache';
import { appendWorkflows } from '@/lib/lib/historical-data';
import type { WorkflowRun, AggregatedWorkflows, WorkflowSummary, RateLimitInfo } from '@/types/github';

/**
 * GET /api/github/workflows
 * 
 * Fetch GitHub Actions workflow run statistics with aggregation.
 * Implements FR-006 with 5-minute caching (FR-011).
 */
export async function GET(request: NextRequest) {
  try {
    // Check authentication
    const session = await auth();
    
    if (!session?.accessToken) {
      return NextResponse.json(
        { 
          error: 'Unauthorized',
          message: 'You must be logged in to access this endpoint',
          timestamp: new Date().toISOString()
        },
        { status: 401 }
      );
    }

    // Parse query parameters
    const searchParams = request.nextUrl.searchParams;
    const refresh = searchParams.get('refresh') === 'true';
    const repoIds = searchParams.get('repoIds')?.split(',').filter(Boolean);
    const groupBy = (searchParams.get('groupBy') || 'day') as 'day' | 'week' | 'month';
    
    // Parse date ranges (default: 90 days ago to now)
    const now = new Date();
    const defaultSince = new Date(now);
    defaultSince.setDate(defaultSince.getDate() - 90);
    
    const since = searchParams.get('since') || defaultSince.toISOString();
    const until = searchParams.get('until') || now.toISOString();

    // Create cache key
    const cacheKey = `workflows:${session.user.id}:${repoIds?.join(',') || 'all'}:${since}:${until}:${groupBy}`;

    // Try to serve from cache unless refresh requested
    if (!refresh) {
      const cached = cache.get<{
        data: WorkflowRun[];
        aggregated: AggregatedWorkflows[];
        summary: WorkflowSummary;
        metadata: {
          lastUpdated: string;
          rateLimit: RateLimitInfo;
        };
      }>(cacheKey);
      
      if (cached) {
        return NextResponse.json(cached, {
          headers: {
            'X-Cache-Status': 'HIT',
            'X-Last-Updated': cached.metadata.lastUpdated,
            'Cache-Control': 'private, max-age=300'
          }
        });
      }
    }

    // Fetch from GitHub API
    const client = createGitHubClient(session.accessToken);
    
    // First, get list of repositories
    const reposCacheKey = `repos:${session.user.id}`;
    let repos: Array<{ id: number; name: string; owner: { login: string } }> = [];
    
    const cachedRepos = cache.get<{ data: Array<{ id: number; name: string; fullName: string; owner: { login: string } }> }>(reposCacheKey);
    
    if (cachedRepos) {
      repos = cachedRepos.data.map(r => ({ id: r.id, name: r.name, owner: { login: r.fullName.split('/')[0] } }));
    } else {
      const { data } = await client.repos.listForAuthenticatedUser({
        per_page: 100,
        sort: 'pushed'
      });
      repos = data.map((repo: { id: number; name: string; owner: { login: string } }) => ({
        id: repo.id,
        name: repo.name,
        owner: { login: repo.owner.login }
      }));
    }

    // Filter by repo IDs if specified
    if (repoIds && repoIds.length > 0) {
      const repoIdSet = new Set(repoIds.map(id => parseInt(id)));
      repos = repos.filter(r => repoIdSet.has(r.id));
    }

    let allWorkflowRuns: WorkflowRun[] = [];
    let rateLimit: RateLimitInfo | undefined;

    // Fetch workflow runs for each repository
    try {
      for (const repo of repos) {
        try {
          const { data: runsData, headers } = await client.actions.listWorkflowRunsForRepo({
            owner: repo.owner.login,
            repo: repo.name,
            per_page: 100,
            created: `${since}..${until}`
          });

          // Map workflow runs to our type
          const runs: WorkflowRun[] = runsData.workflow_runs.map((run) => {
            const startedAt = run.run_started_at || run.created_at;
            const completedAt = run.status === 'completed' ? run.updated_at : null;
            
            let duration: number | null = null;
            if (completedAt) {
              duration = Math.floor((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000);
            }

            return {
              id: run.id,
              repositoryId: repo.id,
              repositoryName: `${repo.owner.login}/${repo.name}`,
              workflowName: run.name || 'Unknown',
              event: run.event,
              status: run.status as "queued" | "in_progress" | "completed",
              conclusion: run.conclusion as "success" | "failure" | "cancelled" | "skipped" | null,
              startedAt,
              completedAt,
              duration,
              url: run.html_url
            };
          });

          allWorkflowRuns = [...allWorkflowRuns, ...runs];

          // Persist workflow data to historical storage (async, non-blocking)
          appendWorkflows(session.user.id, repo.id, runs).catch((error) => {
            console.error(`Failed to persist workflow data for ${repo.owner.login}/${repo.name}:`, error);
          });

          // Extract rate limit info from last request
          rateLimit = {
            limit: parseInt(headers['x-ratelimit-limit'] || '5000'),
            remaining: parseInt(headers['x-ratelimit-remaining'] || '0'),
            reset: new Date(parseInt(headers['x-ratelimit-reset'] || '0') * 1000).toISOString(),
            used: parseInt(String(headers['x-ratelimit-used'] || '0'))
          };

        } catch (error) {
          // Log error for individual repo but continue with others
          console.warn(`Failed to fetch workflows for ${repo.owner.login}/${repo.name}:`, error);
        }
      }

    } catch (error) {
      // Handle rate limit errors
      if (error && typeof error === 'object' && 'status' in error && error.status === 403) {
        const errorResponse = error as { response?: { headers: Record<string, string> } };
        if (errorResponse.response?.headers['x-ratelimit-remaining'] === '0') {
          // Rate limit exceeded - try to serve stale cache
          const stale = cache.get(cacheKey);
          if (stale) {
            return NextResponse.json(stale, {
              status: 429,
              headers: {
                'X-Cache-Status': 'STALE',
                'X-RateLimit-Remaining': '0',
                'X-RateLimit-Reset': errorResponse.response.headers['x-ratelimit-reset']
              }
            });
          }

          return NextResponse.json(
            {
              error: 'RateLimitExceeded',
              message: `GitHub API rate limit exceeded. Resets at ${new Date(parseInt(errorResponse.response.headers['x-ratelimit-reset']) * 1000).toISOString()}`,
              resetAt: new Date(parseInt(errorResponse.response.headers['x-ratelimit-reset']) * 1000).toISOString(),
              timestamp: new Date().toISOString()
            },
            { status: 429 }
          );
        }
      }

      throw error;
    }

    // Calculate summary
    const completedRuns = allWorkflowRuns.filter(run => run.status === 'completed');
    const successfulRuns = completedRuns.filter(run => run.conclusion === 'success').length;
    const failedRuns = completedRuns.filter(run => run.conclusion === 'failure').length;
    const totalRuns = allWorkflowRuns.length;
    
    const avgDuration = completedRuns.length > 0
      ? Math.floor(completedRuns.reduce((sum, run) => sum + (run.duration || 0), 0) / completedRuns.length)
      : 0;

    const summary: WorkflowSummary = {
      totalRuns,
      successRate: completedRuns.length > 0 ? Math.round((successfulRuns / completedRuns.length) * 100) : 0,
      failureCount: failedRuns,
      avgDuration
    };

    // Aggregate data by period
    const aggregated = aggregateWorkflows(allWorkflowRuns, groupBy);

    // Build response
    const response = {
      data: allWorkflowRuns,
      aggregated,
      summary,
      metadata: {
        lastUpdated: new Date().toISOString(),
        rateLimit: rateLimit || {
          limit: 5000,
          remaining: 5000,
          reset: new Date(Date.now() + 3600000).toISOString(),
          used: 0
        }
      }
    };

    // Cache the response
    cache.set(cacheKey, response, 300000); // 5 minutes

    return NextResponse.json(response, {
      headers: {
        'X-Cache-Status': 'MISS',
        'X-Last-Updated': response.metadata.lastUpdated,
        'Cache-Control': 'private, max-age=300',
        'X-RateLimit-Limit': response.metadata.rateLimit.limit.toString(),
        'X-RateLimit-Remaining': response.metadata.rateLimit.remaining.toString(),
        'X-RateLimit-Reset': response.metadata.rateLimit.reset
      }
    });

  } catch (error) {
    console.error('Error fetching workflow runs:', error);
    
    return NextResponse.json(
      {
        error: 'GitHubAPIError',
        message: 'Failed to fetch workflow runs from GitHub',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

/**
 * Aggregate workflow runs by time period
 */
function aggregateWorkflows(
  runs: WorkflowRun[],
  groupBy: 'day' | 'week' | 'month'
): AggregatedWorkflows[] {
  const groups = new Map<string, AggregatedWorkflows>();

  for (const run of runs) {
    const date = new Date(run.startedAt);
    const period = formatPeriod(date, groupBy);

    if (!groups.has(period)) {
      groups.set(period, {
        period,
        repositoryId: null,
        success: 0,
        failure: 0,
        cancelled: 0,
        total: 0
      });
    }

    const group = groups.get(period)!;
    group.total++;

    if (run.status === 'completed') {
      switch (run.conclusion) {
        case 'success':
          group.success++;
          break;
        case 'failure':
          group.failure++;
          break;
        case 'cancelled':
        case 'skipped':
          group.cancelled++;
          break;
      }
    }
  }

  return Array.from(groups.values()).sort((a, b) => a.period.localeCompare(b.period));
}

/**
 * Format date into period string based on grouping
 */
function formatPeriod(date: Date, groupBy: 'day' | 'week' | 'month'): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  switch (groupBy) {
    case 'day':
      return `${year}-${month}-${day}`;
    case 'week':
      const weekNumber = getWeekNumber(date);
      return `${year}-W${String(weekNumber).padStart(2, '0')}`;
    case 'month':
      return `${year}-${month}`;
  }
}

/**
 * Get ISO week number for a date
 */
function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}
