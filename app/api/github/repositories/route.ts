import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/api/auth/[...nextauth]/route';
import { createGitHubClient } from '@/lib/lib/github-client';
import { cache } from '@/lib/lib/cache';
import type { Repository, RateLimitInfo } from '@/types/github';

/**
 * GET /api/github/repositories
 * 
 * Fetch all repositories the authenticated user has access to.
 * Implements FR-002 with 5-minute caching (FR-011).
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

    // Check for cache bypass
    const searchParams = request.nextUrl.searchParams;
    const refresh = searchParams.get('refresh') === 'true';
    
    const cacheKey = `repos:${session.user.id}`;

    // Try to serve from cache unless refresh requested
    if (!refresh) {
      const cached = cache.get<{
        data: Repository[];
        metadata: {
          totalCount: number;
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
    
    let repositories: Repository[] = [];
    let rateLimit: RateLimitInfo | undefined;

    try {
      const { data, headers } = await client.repos.listForAuthenticatedUser({
        per_page: 100,
        sort: 'pushed',
        affiliation: 'owner,collaborator,organization_member'
      });

      // Map GitHub API response to our Repository type
      repositories = await Promise.all(
        data.map(async (repo: {
          id: number;
          name: string;
          full_name: string;
          owner: { login: string; avatar_url: string };
          description: string | null;
          private: boolean;
          html_url: string;
          pushed_at: string | null;
          created_at: string;
        }) => {
          // Check for security advisories and Dependabot alerts
          let hasSecurityAdvisories = false;
          let dependabotAlertsCount = 0;

          try {
            const [advisories, alerts] = await Promise.all([
              client.rest.securityAdvisories.listRepositoryAdvisories({
                owner: repo.owner.login,
                repo: repo.name,
                state: 'published'
              }),
              client.rest.dependabot.listAlertsForRepo({
                owner: repo.owner.login,
                repo: repo.name,
                state: 'open'
              })
            ]);

            hasSecurityAdvisories = advisories.data.length > 0;
            dependabotAlertsCount = alerts.data.length;
          } catch (error) {
            // Ignore errors for individual repos (may lack permissions)
            console.warn(`Failed to fetch security data for ${repo.full_name}:`, error);
          }

          return {
            id: repo.id,
            name: repo.name,
            fullName: repo.full_name,
            owner: {
              login: repo.owner.login,
              avatarUrl: repo.owner.avatar_url
            },
            description: repo.description,
            isPrivate: repo.private,
            url: repo.html_url,
            pushedAt: repo.pushed_at || repo.created_at,
            hasSecurityAdvisories,
            dependabotAlertsCount
          };
        })
      );

      // Extract rate limit info
      rateLimit = {
        limit: parseInt(headers['x-ratelimit-limit'] || '5000'),
        remaining: parseInt(headers['x-ratelimit-remaining'] || '0'),
        reset: new Date(parseInt(headers['x-ratelimit-reset'] || '0') * 1000).toISOString(),
        used: parseInt(headers['x-ratelimit-used'] || '0')
      };

    } catch (error) {
      // Handle GitHub API errors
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
                'X-RateLimit-Reset': errorResponse.response.headers['x-ratelimit-reset'],
                'Retry-After': errorResponse.response.headers['x-ratelimit-reset']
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

    // Build response
    const response = {
      data: repositories,
      metadata: {
        totalCount: repositories.length,
        lastUpdated: new Date().toISOString(),
        rateLimit: rateLimit!
      }
    };

    // Cache the response
    cache.set(cacheKey, response, 300000); // 5 minutes (300000 ms)

    return NextResponse.json(response, {
      headers: {
        'X-Cache-Status': 'MISS',
        'X-Last-Updated': response.metadata.lastUpdated,
        'Cache-Control': 'private, max-age=300',
        'X-RateLimit-Limit': rateLimit!.limit.toString(),
        'X-RateLimit-Remaining': rateLimit!.remaining.toString(),
        'X-RateLimit-Reset': rateLimit!.reset
      }
    });

  } catch (error) {
    console.error('Error fetching repositories:', error);
    
    return NextResponse.json(
      {
        error: 'GitHubAPIError',
        message: 'Failed to fetch repositories from GitHub',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}
