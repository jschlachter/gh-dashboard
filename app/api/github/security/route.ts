import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/api/auth/[...nextauth]/route';
import { createGitHubClient } from '@/lib/lib/github-client';
import { cache } from '@/lib/lib/cache';
import type { SecurityAdvisory, DependabotAlert, RateLimitInfo } from '@/types/github';

/**
 * GET /api/github/security
 * 
 * Fetch security advisories and Dependabot alerts for specified repositories.
 * Implements FR-002a (security advisories) and FR-003 (Dependabot alerts).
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
    const repoIdsParam = searchParams.get('repoIds');
    const refresh = searchParams.get('refresh') === 'true';
    
    const repoIds = repoIdsParam ? repoIdsParam.split(',').map(id => parseInt(id)) : null;
    const cacheKey = `security:${session.user.id}:${repoIds?.join(',') || 'all'}`;

    // Try to serve from cache unless refresh requested
    if (!refresh) {
      const cached = cache.get(cacheKey);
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

    // Fetch repositories first to get the list to query
    const client = createGitHubClient(session.accessToken);
    
    let targetRepos: Array<{ id: number; owner: string; name: string }> = [];
    
    try {
      const { data: repos } = await client.repos.listForAuthenticatedUser({
        per_page: 100,
        affiliation: 'owner,collaborator,organization_member'
      });

      targetRepos = repos
        .filter((repo: { id: number }) => !repoIds || repoIds.includes(repo.id))
        .map((repo: { id: number; owner: { login: string }; name: string }) => ({
          id: repo.id,
          owner: repo.owner.login,
          name: repo.name
        }));

    } catch (error) {
      console.error('Error fetching repositories:', error);
      throw error;
    }

    // Fetch security advisories and Dependabot alerts for each repo
    const advisories: SecurityAdvisory[] = [];
    const dependabotAlerts: DependabotAlert[] = [];
    let rateLimit: RateLimitInfo | undefined;

    await Promise.all(
      targetRepos.map(async (repo) => {
        try {
          // Fetch security advisories
          const { data: advisoryData } = await client.rest.securityAdvisories.listRepositoryAdvisories({
            owner: repo.owner,
            repo: repo.name,
            state: 'published',
            per_page: 100
          });

          advisoryData.forEach((advisory: {
            ghsa_id: string;
            severity: string;
            summary: string;
            description: string;
            cve_id: string | null;
            vulnerabilities?: Array<{
              package?: { name?: string };
              patched_versions?: string;
            }>;
            published_at: string;
            html_url: string;
            state: string;
          }) => {
            advisories.push({
              id: advisory.ghsa_id,
              repositoryId: repo.id,
              repositoryName: `${repo.owner}/${repo.name}`,
              severity: advisory.severity.toLowerCase() as 'critical' | 'high' | 'medium' | 'low',
              title: advisory.summary,
              description: advisory.description,
              cve: advisory.cve_id || null,
              affectedPackage: advisory.vulnerabilities?.[0]?.package?.name || 'Unknown',
              patchedVersion: advisory.vulnerabilities?.[0]?.patched_versions || null,
              publishedAt: advisory.published_at,
              url: advisory.html_url,
              status: advisory.state === 'withdrawn' ? 'dismissed' : 'open'
            });
          });

          // Fetch Dependabot alerts
          const { data: alertData, headers: alertHeaders } = await client.rest.dependabot.listAlertsForRepo({
            owner: repo.owner,
            repo: repo.name,
            state: 'open',
            per_page: 100
          });

          alertData.forEach((alert: {
            number: number;
            security_vulnerability?: {
              severity?: string;
              package?: { name?: string };
              vulnerable_version_range?: string;
              first_patched_version?: { identifier?: string };
            };
            dependency?: { manifest_path?: string };
            created_at: string;
            dismissed_at: string | null;
            dismissed_reason: string | null;
            html_url: string;
            state: string;
          }) => {
            dependabotAlerts.push({
              id: alert.number,
              repositoryId: repo.id,
              repositoryName: `${repo.owner}/${repo.name}`,
              severity: alert.security_vulnerability?.severity?.toLowerCase() as 'critical' | 'high' | 'medium' | 'low',
              package: alert.security_vulnerability?.package?.name || 'Unknown',
              vulnerableVersionRange: alert.security_vulnerability?.vulnerable_version_range || 'Unknown',
              fixedVersion: alert.security_vulnerability?.first_patched_version?.identifier || null,
              manifestPath: alert.dependency?.manifest_path || 'Unknown',
              createdAt: alert.created_at,
              dismissedAt: alert.dismissed_at || null,
              dismissReason: alert.dismissed_reason || null,
              url: alert.html_url,
              state: alert.state
            });
          });

          // Extract rate limit from last response
          rateLimit = {
            limit: parseInt(alertHeaders['x-ratelimit-limit'] || '5000'),
            remaining: parseInt(alertHeaders['x-ratelimit-remaining'] || '0'),
            reset: new Date(parseInt(alertHeaders['x-ratelimit-reset'] || '0') * 1000).toISOString(),
            used: parseInt(alertHeaders['x-ratelimit-used'] || '0')
          };

        } catch (error) {
          // Log but continue with other repos
          console.warn(`Failed to fetch security data for ${repo.owner}/${repo.name}:`, error instanceof Error ? error.message : 'Unknown error');
        }
      })
    );

    // Calculate summary counts by severity
    const advisorySummary = {
      critical: advisories.filter(a => a.severity === 'critical' && a.status === 'open').length,
      high: advisories.filter(a => a.severity === 'high' && a.status === 'open').length,
      medium: advisories.filter(a => a.severity === 'medium' && a.status === 'open').length,
      low: advisories.filter(a => a.severity === 'low' && a.status === 'open').length
    };

    const dependabotSummary = {
      critical: dependabotAlerts.filter(a => a.severity === 'critical' && a.state === 'open').length,
      high: dependabotAlerts.filter(a => a.severity === 'high' && a.state === 'open').length,
      medium: dependabotAlerts.filter(a => a.severity === 'medium' && a.state === 'open').length,
      low: dependabotAlerts.filter(a => a.severity === 'low' && a.state === 'open').length
    };

    // Build response
    const response = {
      data: {
        advisories,
        dependabotAlerts
      },
      summary: {
        advisories: advisorySummary,
        dependabot: dependabotSummary
      },
      metadata: {
        lastUpdated: new Date().toISOString(),
        rateLimit: rateLimit || {
          limit: 5000,
          remaining: 0,
          reset: new Date().toISOString(),
          used: 0
        }
      }
    };

    // Cache the response
    cache.set(cacheKey, response, 300000); // 5 minutes (300000 ms)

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
    console.error('Error fetching security data:', error);

    // Handle rate limit errors
    if (error && typeof error === 'object' && 'status' in error && error.status === 403) {
      const errorResponse = error as { response?: { headers: Record<string, string> } };
      if (errorResponse.response?.headers['x-ratelimit-remaining'] === '0') {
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
    
    return NextResponse.json(
      {
        error: 'GitHubAPIError',
        message: 'Failed to fetch security data from GitHub',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}
