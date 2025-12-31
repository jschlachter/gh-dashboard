# Data Model: GitHub Repository Management Dashboard

**Date**: December 27, 2025  
**Purpose**: Define entities, relationships, validation rules, and state transitions

---

## Entity Definitions

### 1. User

Represents an authenticated GitHub user accessing the dashboard.

**Fields:**
- `id: string` - GitHub user ID (from OAuth token)
- `login: string` - GitHub username
- `avatarUrl: string` - Profile picture URL
- `accessToken: string` - OAuth access token (encrypted, server-side only)
- `tokenExpiry: Date` - Token expiration timestamp
- `rateLimit: RateLimitInfo` - Current GitHub API rate limit status

**Relationships:**
- Has many `Repository` (via GitHub API, not stored)
- Has one `DashboardLayout` (user preferences)

**Validation Rules:**
- `accessToken` MUST be present and valid for all API requests
- `tokenExpiry` MUST be checked before each API call; re-authenticate if expired
- `rateLimit.remaining` MUST be >0 to fetch new data; fallback to cache if 0

**State Transitions:**
- `unauthenticated` → `authenticated` (via GitHub OAuth callback)
- `authenticated` → `expired` (when `tokenExpiry` < now)
- `expired` → `authenticated` (via re-authentication flow)

---

### 2. Repository

Represents a GitHub repository the user has access to.

**Fields:**
- `id: number` - GitHub repository ID
- `name: string` - Repository name (e.g., "my-app")
- `fullName: string` - Owner/repo format (e.g., "octocat/my-app")
- `owner: { login: string; avatarUrl: string }` - Repository owner info
- `description: string | null` - Repository description
- `isPrivate: boolean` - Visibility status
- `url: string` - GitHub URL (e.g., "https://github.com/octocat/my-app")
- `pushedAt: Date` - Last commit timestamp
- `hasSecurityAdvisories: boolean` - Whether repo has active advisories (cached)
- `dependabotAlertsCount: number` - Total Dependabot alerts (cached)

**Relationships:**
- Belongs to `User` (access control via GitHub OAuth scopes)
- Has many `SecurityAdvisory`
- Has many `DependabotAlert`
- Has many `PullRequest`
- Has many `Commit` (historical)
- Has many `WorkflowRun` (historical)

**Validation Rules:**
- `id` MUST be unique across all repositories
- `fullName` MUST match pattern `^[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+$`
- `url` MUST be a valid HTTPS URL starting with `https://github.com/`

**State Transitions:**
- `active` (user has access) → `revoked` (access removed, repo deleted from dashboard)

---

### 3. SecurityAdvisory

Represents a GitHub security advisory for a repository.

**Fields:**
- `id: string` - GitHub advisory ID (e.g., "GHSA-xxxx-xxxx-xxxx")
- `repositoryId: number` - Foreign key to `Repository`
- `severity: 'critical' | 'high' | 'medium' | 'low'` - Severity level
- `title: string` - Advisory title
- `description: string` - Detailed description
- `cve: string | null` - CVE identifier (if applicable)
- `affectedPackage: string` - Vulnerable package name
- `patchedVersion: string | null` - Fixed version (if available)
- `publishedAt: Date` - Advisory publication date
- `url: string` - GitHub advisory URL
- `status: 'open' | 'dismissed' | 'fixed'` - Remediation status

**Relationships:**
- Belongs to `Repository`

**Validation Rules:**
- `severity` MUST be one of the enum values
- `url` MUST be a valid GitHub advisory URL (`https://github.com/advisories/`)
- `status` defaults to `open` when first fetched

**State Transitions:**
- `open` → `dismissed` (user acknowledges but doesn't fix)
- `open` → `fixed` (vulnerability patched)
- `dismissed` → `open` (user reopens for review)

---

### 4. DependabotAlert

Represents an automated Dependabot security alert.

**Fields:**
- `id: number` - GitHub alert ID
- `repositoryId: number` - Foreign key to `Repository`
- `severity: 'critical' | 'high' | 'medium' | 'low'` - Alert severity
- `package: string` - Vulnerable dependency name
- `vulnerableVersionRange: string` - Affected versions
- `fixedVersion: string | null` - Available fix version
- `manifestPath: string` - Path to dependency file (e.g., "package.json")
- `createdAt: Date` - Alert creation date
- `dismissedAt: Date | null` - Dismissal timestamp
- `dismissReason: string | null` - User-provided reason for dismissal
- `url: string` - GitHub alert URL
- `state: 'open' | 'dismissed' | 'fixed'` - Alert state

**Relationships:**
- Belongs to `Repository`

**Validation Rules:**
- `severity` MUST match `SecurityAdvisory.severity` enum
- `state` defaults to `open` when first fetched
- `dismissedAt` MUST be null if `state` is `open`
- `dismissReason` MUST be present if `state` is `dismissed`

**State Transitions:**
- `open` → `dismissed` (user dismisses alert)
- `open` → `fixed` (dependency updated)
- `dismissed` → `open` (user reopens alert)
- `fixed` cannot transition (terminal state)

---

### 5. PullRequest

Represents a GitHub pull request.

**Fields:**
- `id: number` - GitHub PR ID
- `number: number` - PR number (e.g., #42)
- `repositoryId: number` - Foreign key to `Repository`
- `title: string` - PR title
- `author: { login: string; avatarUrl: string }` - PR author info
- `state: 'open' | 'closed'` - PR state
- `merged: boolean` - Whether PR was merged (vs. closed without merge)
- `draft: boolean` - Draft PR status
- `createdAt: Date` - PR creation timestamp
- `updatedAt: Date` - Last update timestamp
- `mergedAt: Date | null` - Merge timestamp (if merged)
- `closedAt: Date | null` - Close timestamp (if closed without merge)
- `reviewDecision: 'approved' | 'changes_requested' | 'review_required' | null` - Review status
- `commentsCount: number` - Total comments
- `url: string` - GitHub PR URL

**Relationships:**
- Belongs to `Repository`

**Validation Rules:**
- `number` MUST be unique within a `Repository`
- `mergedAt` MUST be null if `merged` is false
- `closedAt` MUST be null if `state` is `open`
- `url` MUST match pattern `https://github.com/{owner}/{repo}/pull/{number}`

**State Transitions:**
- `open` → `closed` (PR closed without merge)
- `open` → `merged` (PR merged; sets `merged = true`, `state = closed`)
- `draft` → `ready` (draft flag toggled)

**Aggregation Rules (for tile display):**
- **Average time to merge**: `(mergedAt - createdAt)` for all merged PRs in time range
- **Open count**: Count of PRs where `state = open`
- **Merge rate**: `merged PRs / total closed PRs` in time range

---

### 6. Commit

Represents a code commit (historical data for trends).

**Fields:**
- `sha: string` - Commit SHA (unique identifier)
- `repositoryId: number` - Foreign key to `Repository`
- `message: string` - Commit message (truncated to 100 chars)
- `author: { name: string; email: string }` - Commit author
- `timestamp: Date` - Commit date/time
- `url: string` - GitHub commit URL

**Relationships:**
- Belongs to `Repository`

**Validation Rules:**
- `sha` MUST be a valid 40-character hex string
- `timestamp` MUST be in the past
- `url` MUST match pattern `https://github.com/{owner}/{repo}/commit/{sha}`

**Aggregation Rules (for tile display):**
- **Daily**: Group by `DATE(timestamp)`, count commits per day
- **Weekly**: Group by `YEARWEEK(timestamp)`, count commits per week
- **Monthly**: Group by `YEAR-MONTH(timestamp)`, count commits per month
- **Retention**: Keep last 90 days of commit data for trends

---

### 7. WorkflowRun

Represents a GitHub Actions workflow execution (historical data for trends).

**Fields:**
- `id: number` - GitHub workflow run ID
- `repositoryId: number` - Foreign key to `Repository`
- `workflowName: string` - Workflow file name (e.g., "CI")
- `event: string` - Trigger event (e.g., "push", "pull_request")
- `status: 'queued' | 'in_progress' | 'completed'` - Execution status
- `conclusion: 'success' | 'failure' | 'cancelled' | 'skipped' | null` - Final result
- `startedAt: Date` - Run start timestamp
- `completedAt: Date | null` - Run completion timestamp
- `duration: number | null` - Execution time in seconds
- `url: string` - GitHub workflow run URL

**Relationships:**
- Belongs to `Repository`

**Validation Rules:**
- `conclusion` MUST be null if `status` is not `completed`
- `completedAt` MUST be null if `status` is not `completed`
- `duration` MUST be `(completedAt - startedAt)` when available
- `url` MUST match pattern `https://github.com/{owner}/{repo}/actions/runs/{id}`

**State Transitions:**
- `queued` → `in_progress` → `completed`
- `in_progress` → `cancelled` (manual cancellation)

**Aggregation Rules (for tile display):**
- **Success rate**: `count(conclusion = success) / count(status = completed)` in time range
- **Failure count**: `count(conclusion = failure)` in time range
- **Daily/Weekly/Monthly**: Group by `DATE/WEEK/MONTH(startedAt)`, count by conclusion
- **Retention**: Keep last 90 days of workflow run data

---

### 8. DashboardLayout

Represents a user's saved dashboard configuration (tile order and preferences).

**Fields:**
- `userId: string` - Foreign key to `User`
- `tileOrder: string[]` - Array of tile IDs in display order (e.g., `['security', 'prs', 'commits']`)
- `hiddenTiles: string[]` - Array of tile IDs user has hidden (future feature)
- `lastModified: Date` - Last layout update timestamp
- `version: number` - Schema version for future migrations

**Relationships:**
- Belongs to `User` (one-to-one)

**Validation Rules:**
- `tileOrder` MUST contain only valid tile IDs from `TileConfig.type` enum
- `tileOrder` MUST NOT contain duplicates
- `hiddenTiles` MUST NOT overlap with `tileOrder`
- `version` defaults to `1` for current schema

**State Transitions:**
- `default` (first load, uses hardcoded order) → `customized` (user reorders tiles)
- Layout persists on each drag-and-drop action

**Persistence:**
- **Storage**: `localStorage` for MVP (key: `dashboard-layout-${userId}`)
- **Future**: Migrate to API route (`POST /api/layout`) for multi-device sync

---

### 9. TileConfig

Represents a dashboard tile component configuration (frontend state, not persisted).

**Fields:**
- `id: string` - Unique tile identifier (e.g., "security-advisories")
- `type: 'security' | 'dependabot' | 'pull-requests' | 'commits' | 'workflows' | 'repositories'` - Tile type
- `title: string` - Display title (e.g., "Security Advisories")
- `icon: React.ComponentType` - Icon component (from lucide-react)
- `color: string` - Tailwind color class (e.g., "border-red-500")
- `size: 'sm' | 'md' | 'lg'` - Tile size (all fixed to `md` in MVP)
- `refreshInterval: number` - Auto-refresh interval in seconds (default: 300 = 5 min)
- `lastUpdated: Date | null` - Last data fetch timestamp

**Validation Rules:**
- `type` MUST be unique (no duplicate tile types)
- `refreshInterval` MUST be ≥60 seconds (prevent API spam)

---

### 10. RateLimitInfo

Represents GitHub API rate limit status (embedded in `User` entity).

**Fields:**
- `limit: number` - Total requests allowed per hour (e.g., 5000)
- `remaining: number` - Requests left in current window
- `reset: Date` - Timestamp when limit resets
- `used: number` - Requests consumed in current window

**Validation Rules:**
- `remaining` MUST be ≥0
- `limit` MUST match GitHub's authenticated user limit (5000)
- `reset` MUST be in the future

**Display Logic:**
- Show warning if `remaining < 100`
- Block new fetches if `remaining = 0`, show countdown to `reset`

---

## Relationships Diagram

```
User (1) ──has──> (1) DashboardLayout
  │
  └──accesses──> (n) Repository
                   │
                   ├──has──> (n) SecurityAdvisory
                   ├──has──> (n) DependabotAlert
                   ├──has──> (n) PullRequest
                   ├──has──> (n) Commit
                   └──has──> (n) WorkflowRun
```

---

## Data Flow

### 1. Initial Load (Dashboard Page)
1. **Auth check**: Server Component fetches `User` from NextAuth session
2. **Repository fetch**: API route calls GitHub `/user/repos`, caches result
3. **Tile data fetch**: For each tile type, parallel API calls:
   - Security: `/repos/{owner}/{repo}/security-advisories` + `/repos/{owner}/{repo}/dependabot/alerts`
   - PRs: `/repos/{owner}/{repo}/pulls?state=all`
   - Commits: `/repos/{owner}/{repo}/commits?since={90_days_ago}`
   - Workflows: `/repos/{owner}/{repo}/actions/runs?created=>={90_days_ago}`
4. **Cache write**: Store responses in `GitHubDataCache` with 5-min TTL
5. **Historical write**: Append new commits/PRs/workflows to `github-history.json`
6. **Layout fetch**: Load `DashboardLayout` from localStorage or use default order
7. **Render**: Server Component passes data to Client Component (`DashboardGrid`)

### 2. Manual Refresh (User Clicks Refresh Button)
1. **Invalidate cache**: Call `cache.invalidate(key)` for specific tile or all tiles
2. **Re-fetch**: Repeat steps 3-7 from initial load
3. **Optimistic UI**: Show skeleton loader during fetch

### 3. Drag-and-Drop Reorder
1. **Client interaction**: User drags tile to new position
2. **State update**: `DashboardGrid` updates `tileOrder` array
3. **Persist**: Save new order to localStorage (`dashboard-layout-${userId}`)
4. **Re-render**: Tiles display in new order immediately (no page reload)

### 4. Drill-Down (Click Tile)
1. **Client interaction**: User clicks tile
2. **Modal open**: Display `Dialog` (desktop) or `Sheet` (mobile) with detailed data
3. **Render**: Show list of all items (e.g., all security advisories) with links to GitHub

---

## Validation Summary

| Entity | Required Fields | Unique Constraints | Foreign Keys |
|--------|----------------|-------------------|--------------|
| User | id, login, accessToken | id | - |
| Repository | id, name, fullName, owner, url | id | userId (via API) |
| SecurityAdvisory | id, repositoryId, severity, title | id | repositoryId |
| DependabotAlert | id, repositoryId, severity, package | id | repositoryId |
| PullRequest | id, number, repositoryId, title, state | (repositoryId, number) | repositoryId |
| Commit | sha, repositoryId, timestamp | sha | repositoryId |
| WorkflowRun | id, repositoryId, workflowName, status | id | repositoryId |
| DashboardLayout | userId, tileOrder | userId | userId |

---

## Aggregation Queries (for Tiles)

### Security Tile
```typescript
const securitySummary = {
  critical: advisories.filter(a => a.severity === 'critical' && a.status === 'open').length,
  high: advisories.filter(a => a.severity === 'high' && a.status === 'open').length,
  medium: advisories.filter(a => a.severity === 'medium' && a.status === 'open').length,
  low: advisories.filter(a => a.severity === 'low' && a.status === 'open').length,
};
```

### Dependabot Tile
```typescript
const dependabotSummary = {
  critical: alerts.filter(a => a.severity === 'critical' && a.state === 'open').length,
  high: alerts.filter(a => a.severity === 'high' && a.state === 'open').length,
  medium: alerts.filter(a => a.severity === 'medium' && a.state === 'open').length,
  low: alerts.filter(a => a.severity === 'low' && a.state === 'open').length,
};
```

### Pull Request Tile
```typescript
const prSummary = {
  open: pullRequests.filter(pr => pr.state === 'open').length,
  avgTimeToMerge: average(
    pullRequests
      .filter(pr => pr.merged)
      .map(pr => pr.mergedAt! - pr.createdAt)
  ),
  mergeRate: pullRequests.filter(pr => pr.merged).length / pullRequests.filter(pr => pr.state === 'closed').length,
};
```

### Commit Tile (Daily)
```typescript
const commitsByDay = groupBy(commits, c => format(c.timestamp, 'yyyy-MM-dd'));
const dailyData = Object.entries(commitsByDay).map(([date, commits]) => ({
  date,
  count: commits.length,
}));
```

### Workflow Tile (Weekly)
```typescript
const workflowsByWeek = groupBy(workflows, w => format(w.startedAt, 'yyyy-ww'));
const weeklyData = Object.entries(workflowsByWeek).map(([week, runs]) => ({
  week,
  success: runs.filter(r => r.conclusion === 'success').length,
  failed: runs.filter(r => r.conclusion === 'failure').length,
}));
```

### Repositories Tile
```typescript
const repositoriesSummary = {
  total: repositories.length,
  private: repositories.filter(r => r.isPrivate).length,
  public: repositories.filter(r => !r.isPrivate).length,
  withSecurityIssues: repositories.filter(r => r.hasSecurityAdvisories || r.dependabotAlertsCount > 0).length,
  recentlyUpdated: repositories.filter(r => 
    new Date(r.pushedAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
  ).length,
};

// For detailed view/modal:
const sortedRepositories = repositories.sort((a, b) => 
  new Date(b.pushedAt).getTime() - new Date(a.pushedAt).getTime()
);
```

---

**Phase 1 (Part 1) Complete** ✅  
Data model defined. Next: API contracts.
