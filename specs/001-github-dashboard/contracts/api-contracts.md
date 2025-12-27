# API Contracts: GitHub Repository Management Dashboard

**Date**: December 27, 2025  
**Format**: REST API (Next.js Route Handlers)  
**Base URL**: `/api`  
**Authentication**: NextAuth session required for all endpoints (except `/api/auth/*`)

---

## Authentication Endpoints

### POST /api/auth/signin
**Description**: Initiate GitHub OAuth flow  
**Handler**: NextAuth.js built-in

**Request:**
```typescript
// No body required; redirects to GitHub OAuth
```

**Response (302 Redirect):**
```
Location: https://github.com/login/oauth/authorize?client_id=...
```

---

### POST /api/auth/callback/github
**Description**: GitHub OAuth callback handler  
**Handler**: NextAuth.js built-in

**Request (Query Parameters):**
```typescript
{
  code: string; // OAuth authorization code
  state: string; // CSRF protection token
}
```

**Response (302 Redirect):**
```
Location: /dashboard
Set-Cookie: next-auth.session-token=...
```

---

### POST /api/auth/signout
**Description**: Sign out current user  
**Handler**: NextAuth.js built-in

**Response (302 Redirect):**
```
Location: /
Set-Cookie: next-auth.session-token=; Max-Age=0
```

---

## GitHub Data Endpoints

### GET /api/github/repositories

**Description**: Fetch all repositories the authenticated user has access to  
**Functional Requirement**: FR-002 (display only user's repos)  
**Caching**: 5-minute TTL (FR-011)

**Request Headers:**
```typescript
{
  Cookie: "next-auth.session-token=..."
}
```

**Request Query Parameters:**
```typescript
{
  refresh?: 'true' | 'false'; // Force cache bypass (default: false)
}
```

**Response (200 OK):**
```typescript
{
  data: Repository[];
  metadata: {
    totalCount: number;
    lastUpdated: string; // ISO 8601 timestamp
    rateLimit: RateLimitInfo;
  };
}

// Types
interface Repository {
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

interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: string; // ISO 8601
  used: number;
}
```

**Error Responses:**
```typescript
// 401 Unauthorized (no session)
{
  error: "Unauthorized",
  message: "You must be logged in to access this endpoint"
}

// 429 Too Many Requests (rate limit exceeded)
{
  error: "RateLimitExceeded",
  message: "GitHub API rate limit exceeded. Resets at {timestamp}",
  resetAt: string; // ISO 8601
}

// 500 Internal Server Error (GitHub API error)
{
  error: "GitHubAPIError",
  message: "Failed to fetch repositories from GitHub",
  details: string; // GitHub error message
}
```

---

### GET /api/github/security

**Description**: Fetch security advisories and Dependabot alerts for specified repositories  
**Functional Requirement**: FR-002a (security advisories), FR-003 (Dependabot alerts)  
**Caching**: 5-minute TTL (FR-011)

**Request Query Parameters:**
```typescript
{
  repoIds?: string; // Comma-separated repo IDs (e.g., "123,456"); omit for all repos
  refresh?: 'true' | 'false'; // Force cache bypass
}
```

**Response (200 OK):**
```typescript
{
  data: {
    advisories: SecurityAdvisory[];
    dependabotAlerts: DependabotAlert[];
  };
  summary: {
    advisories: {
      critical: number;
      high: number;
      medium: number;
      low: number;
    };
    dependabot: {
      critical: number;
      high: number;
      medium: number;
      low: number;
    };
  };
  metadata: {
    lastUpdated: string;
    rateLimit: RateLimitInfo;
  };
}

// Types
interface SecurityAdvisory {
  id: string;
  repositoryId: number;
  repositoryName: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  cve: string | null;
  affectedPackage: string;
  patchedVersion: string | null;
  publishedAt: string; // ISO 8601
  url: string;
  status: 'open' | 'dismissed' | 'fixed';
}

interface DependabotAlert {
  id: number;
  repositoryId: number;
  repositoryName: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  package: string;
  vulnerableVersionRange: string;
  fixedVersion: string | null;
  manifestPath: string;
  createdAt: string; // ISO 8601
  dismissedAt: string | null;
  dismissReason: string | null;
  url: string;
  state: 'open' | 'dismissed' | 'fixed';
}
```

**Error Responses:** Same as `/api/github/repositories`

---

### GET /api/github/pull-requests

**Description**: Fetch pull request statistics for specified repositories  
**Functional Requirement**: FR-004 (PR statistics with merge rate and average time)  
**Caching**: 5-minute TTL (FR-011)

**Request Query Parameters:**
```typescript
{
  repoIds?: string; // Comma-separated repo IDs
  state?: 'open' | 'closed' | 'all'; // Default: 'all'
  since?: string; // ISO 8601 date (default: 90 days ago)
  refresh?: 'true' | 'false';
}
```

**Response (200 OK):**
```typescript
{
  data: PullRequest[];
  summary: {
    openCount: number;
    mergedCount: number;
    closedCount: number;
    avgTimeToMerge: number; // Seconds
    mergeRate: number; // Percentage (0-100)
  };
  metadata: {
    lastUpdated: string;
    rateLimit: RateLimitInfo;
  };
}

// Types
interface PullRequest {
  id: number;
  number: number;
  repositoryId: number;
  repositoryName: string;
  title: string;
  author: {
    login: string;
    avatarUrl: string;
  };
  state: 'open' | 'closed';
  merged: boolean;
  draft: boolean;
  createdAt: string; // ISO 8601
  updatedAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  reviewDecision: 'approved' | 'changes_requested' | 'review_required' | null;
  commentsCount: number;
  url: string;
}
```

**Error Responses:** Same as `/api/github/repositories`

---

### GET /api/github/commits

**Description**: Fetch commit activity for specified repositories (historical data)  
**Functional Requirement**: FR-005 (commit activity with daily/weekly/monthly aggregation)  
**Caching**: 5-minute TTL (FR-011)

**Request Query Parameters:**
```typescript
{
  repoIds?: string; // Comma-separated repo IDs
  since?: string; // ISO 8601 date (default: 90 days ago)
  until?: string; // ISO 8601 date (default: now)
  groupBy?: 'day' | 'week' | 'month'; // Default: 'day'
  refresh?: 'true' | 'false';
}
```

**Response (200 OK):**
```typescript
{
  data: Commit[]; // Raw commit list (for drill-down modal)
  aggregated: AggregatedCommits[]; // For chart rendering
  summary: {
    totalCommits: number;
    mostActiveRepo: string;
    avgCommitsPerDay: number;
  };
  metadata: {
    lastUpdated: string;
    rateLimit: RateLimitInfo;
  };
}

// Types
interface Commit {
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

interface AggregatedCommits {
  period: string; // 'YYYY-MM-DD' (day), 'YYYY-Www' (week), 'YYYY-MM' (month)
  repositoryId: number | null; // null = all repos
  count: number;
}
```

**Error Responses:** Same as `/api/github/repositories`

---

### GET /api/github/workflows

**Description**: Fetch GitHub Actions workflow run statistics (historical data)  
**Functional Requirement**: FR-006 (workflow runs with success/failure counts)  
**Caching**: 5-minute TTL (FR-011)

**Request Query Parameters:**
```typescript
{
  repoIds?: string; // Comma-separated repo IDs
  since?: string; // ISO 8601 date (default: 90 days ago)
  until?: string; // ISO 8601 date (default: now)
  groupBy?: 'day' | 'week' | 'month'; // Default: 'day'
  refresh?: 'true' | 'false';
}
```

**Response (200 OK):**
```typescript
{
  data: WorkflowRun[]; // Raw workflow run list
  aggregated: AggregatedWorkflows[]; // For chart rendering
  summary: {
    totalRuns: number;
    successRate: number; // Percentage (0-100)
    failureCount: number;
    avgDuration: number; // Seconds
  };
  metadata: {
    lastUpdated: string;
    rateLimit: RateLimitInfo;
  };
}

// Types
interface WorkflowRun {
  id: number;
  repositoryId: number;
  repositoryName: string;
  workflowName: string;
  event: string;
  status: 'queued' | 'in_progress' | 'completed';
  conclusion: 'success' | 'failure' | 'cancelled' | 'skipped' | null;
  startedAt: string; // ISO 8601
  completedAt: string | null;
  duration: number | null; // Seconds
  url: string;
}

interface AggregatedWorkflows {
  period: string; // 'YYYY-MM-DD' (day), 'YYYY-Www' (week), 'YYYY-MM' (month)
  repositoryId: number | null;
  success: number;
  failure: number;
  cancelled: number;
  total: number;
}
```

**Error Responses:** Same as `/api/github/repositories`

---

## Dashboard Layout Endpoints

### GET /api/layout

**Description**: Fetch user's saved dashboard tile layout  
**Functional Requirement**: FR-010 (persist custom tile arrangement)

**Response (200 OK):**
```typescript
{
  data: DashboardLayout | null; // null if no saved layout (use default)
}

// Types
interface DashboardLayout {
  userId: string;
  tileOrder: string[]; // Array of tile IDs (e.g., ['security', 'prs', 'commits'])
  hiddenTiles: string[]; // Future feature
  lastModified: string; // ISO 8601
  version: number;
}
```

**Error Responses:**
```typescript
// 401 Unauthorized
{
  error: "Unauthorized",
  message: "You must be logged in to access this endpoint"
}
```

---

### POST /api/layout

**Description**: Save user's dashboard tile layout  
**Functional Requirement**: FR-010 (persist custom tile arrangement)

**Request Body:**
```typescript
{
  tileOrder: string[]; // Array of tile IDs
  hiddenTiles?: string[]; // Optional
}
```

**Validation Rules:**
- `tileOrder` MUST contain only valid tile IDs: `['security', 'dependabot', 'pull-requests', 'commits', 'workflows']`
- `tileOrder` MUST NOT contain duplicates
- `hiddenTiles` MUST NOT overlap with `tileOrder`

**Response (200 OK):**
```typescript
{
  data: DashboardLayout; // Updated layout
  message: "Layout saved successfully"
}
```

**Error Responses:**
```typescript
// 400 Bad Request (validation error)
{
  error: "ValidationError",
  message: "Invalid tile order",
  details: {
    invalidTiles: string[]; // Tile IDs not in allowed list
    duplicates: string[]; // Duplicate tile IDs
  }
}

// 401 Unauthorized
{
  error: "Unauthorized",
  message: "You must be logged in to save layout"
}
```

---

## Rate Limiting

All GitHub data endpoints respect GitHub API rate limits:
- **Authenticated requests**: 5000 requests/hour
- **Response header**: `X-RateLimit-Remaining` indicates requests left
- **Behavior when exceeded**: Return cached data (even if expired) + 429 status code

**Rate Limit Response Headers (all endpoints):**
```
X-RateLimit-Limit: 5000
X-RateLimit-Remaining: 4987
X-RateLimit-Reset: 1703721600 (Unix timestamp)
X-Cache-Status: HIT | MISS | STALE (custom header)
```

---

## Error Handling

### Standard Error Response Format
```typescript
{
  error: string; // Error code (PascalCase)
  message: string; // Human-readable message
  details?: any; // Optional additional context
  timestamp: string; // ISO 8601
}
```

### HTTP Status Codes
- `200 OK`: Success
- `400 Bad Request`: Validation error (invalid parameters)
- `401 Unauthorized`: Missing or invalid authentication
- `403 Forbidden`: Insufficient GitHub permissions
- `429 Too Many Requests`: Rate limit exceeded
- `500 Internal Server Error`: Unexpected server error
- `502 Bad Gateway`: GitHub API unavailable

---

## Caching Behavior

### Cache Headers
```
Cache-Control: private, max-age=300 (5 minutes)
X-Cache-Status: HIT | MISS | STALE
X-Last-Updated: 2025-12-27T10:30:00Z
```

### Cache Invalidation
- **Manual refresh**: `?refresh=true` query parameter bypasses cache
- **Automatic refresh**: 5-minute TTL (FR-011)
- **Rate limit protection**: Serve stale cache if rate limit reached

---

## Pagination

For endpoints returning large datasets (future enhancement):
```typescript
// Request Query Parameters
{
  page?: number; // Default: 1
  perPage?: number; // Default: 30, max: 100
}

// Response
{
  data: T[];
  pagination: {
    page: number;
    perPage: number;
    totalPages: number;
    totalCount: number;
  };
}
```

**Note**: Not implemented in MVP (all repos fetched at once; max 100 per FR requirement).

---

## OpenAPI Schema Summary

```yaml
openapi: 3.0.0
info:
  title: GitHub Dashboard API
  version: 1.0.0
servers:
  - url: /api
paths:
  /github/repositories:
    get:
      summary: Fetch user repositories
      security:
        - sessionCookie: []
      responses:
        '200':
          description: Success
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RepositoriesResponse'
  /github/security:
    get:
      summary: Fetch security advisories and Dependabot alerts
      security:
        - sessionCookie: []
      responses:
        '200':
          description: Success
  # ... (additional endpoints)
components:
  securitySchemes:
    sessionCookie:
      type: apiKey
      in: cookie
      name: next-auth.session-token
  schemas:
    # ... (entity schemas from data-model.md)
```

**Full OpenAPI spec**: See `openapi.yaml` (future task: generate from TypeScript types)

---

**Phase 1 (Part 2) Complete** ✅  
API contracts defined. Next: quickstart.md
