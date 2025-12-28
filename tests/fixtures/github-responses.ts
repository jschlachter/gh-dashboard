/**
 * Mock Service Worker (MSW) handlers for GitHub API
 * Provides realistic mock responses for integration testing
 */

import { http, HttpResponse } from "msw";

/**
 * Mock GitHub API responses
 */
export const mockRepositories = [
  {
    id: 123456789,
    name: "test-repo",
    full_name: "testuser/test-repo",
    owner: {
      login: "testuser",
      avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
    },
    description: "A test repository for GitHub dashboard",
    private: false,
    html_url: "https://github.com/testuser/test-repo",
    pushed_at: "2025-12-27T10:00:00Z",
  },
  {
    id: 987654321,
    name: "another-repo",
    full_name: "testuser/another-repo",
    owner: {
      login: "testuser",
      avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
    },
    description: "Another test repository",
    private: true,
    html_url: "https://github.com/testuser/another-repo",
    pushed_at: "2025-12-26T15:30:00Z",
  },
];

export const mockSecurityAdvisories = [
  {
    ghsa_id: "GHSA-xxxx-yyyy-zzzz",
    severity: "high",
    summary: "SQL Injection vulnerability in database package",
    description: "A SQL injection vulnerability was found in the database query builder.",
    cve_id: "CVE-2025-12345",
    package: {
      name: "database-lib",
      ecosystem: "npm",
    },
    patched_versions: ">=2.1.0",
    published_at: "2025-12-20T08:00:00Z",
    html_url: "https://github.com/advisories/GHSA-xxxx-yyyy-zzzz",
  },
];

export const mockDependabotAlerts = [
  {
    number: 1,
    state: "open",
    security_advisory: {
      ghsa_id: "GHSA-aaaa-bbbb-cccc",
      severity: "critical",
      summary: "Remote Code Execution in library",
    },
    security_vulnerability: {
      package: {
        name: "vulnerable-lib",
        ecosystem: "npm",
      },
      vulnerable_version_range: "< 3.0.0",
      first_patched_version: {
        identifier: "3.0.0",
      },
    },
    dependency: {
      manifest_path: "package.json",
    },
    created_at: "2025-12-25T12:00:00Z",
    dismissed_at: null,
    html_url: "https://github.com/testuser/test-repo/security/dependabot/1",
  },
];

export const mockPullRequests = [
  {
    id: 111111,
    number: 42,
    title: "Add new feature",
    state: "open",
    user: {
      login: "contributor",
      avatar_url: "https://avatars.githubusercontent.com/u/2?v=4",
    },
    draft: false,
    created_at: "2025-12-15T09:00:00Z",
    updated_at: "2025-12-27T08:00:00Z",
    merged_at: null,
    closed_at: null,
    comments: 5,
    html_url: "https://github.com/testuser/test-repo/pull/42",
  },
  {
    id: 222222,
    number: 41,
    title: "Fix bug in authentication",
    state: "closed",
    user: {
      login: "testuser",
      avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
    },
    draft: false,
    created_at: "2025-12-10T10:00:00Z",
    updated_at: "2025-12-22T14:00:00Z",
    merged_at: "2025-12-22T14:00:00Z",
    closed_at: "2025-12-22T14:00:00Z",
    comments: 3,
    html_url: "https://github.com/testuser/test-repo/pull/41",
  },
];

export const mockCommits = [
  {
    sha: "abc123def456",
    commit: {
      message: "Add user authentication flow",
      author: {
        name: "Test User",
        email: "test@example.com",
        date: "2025-12-27T10:00:00Z",
      },
    },
    html_url: "https://github.com/testuser/test-repo/commit/abc123def456",
  },
  {
    sha: "def456ghi789",
    commit: {
      message: "Update documentation",
      author: {
        name: "Test User",
        email: "test@example.com",
        date: "2025-12-26T14:30:00Z",
      },
    },
    html_url: "https://github.com/testuser/test-repo/commit/def456ghi789",
  },
];

export const mockWorkflowRuns = [
  {
    id: 333333,
    name: "CI",
    status: "completed",
    conclusion: "success",
    created_at: "2025-12-27T09:00:00Z",
    updated_at: "2025-12-27T09:15:00Z",
    run_started_at: "2025-12-27T09:00:00Z",
    event: "push",
    html_url: "https://github.com/testuser/test-repo/actions/runs/333333",
  },
  {
    id: 444444,
    name: "Tests",
    status: "completed",
    conclusion: "failure",
    created_at: "2025-12-26T16:00:00Z",
    updated_at: "2025-12-26T16:10:00Z",
    run_started_at: "2025-12-26T16:00:00Z",
    event: "pull_request",
    html_url: "https://github.com/testuser/test-repo/actions/runs/444444",
  },
];

export const mockRateLimit = {
  resources: {
    core: {
      limit: 5000,
      remaining: 4950,
      reset: Math.floor(Date.now() / 1000) + 3600,
      used: 50,
    },
  },
};

/**
 * MSW request handlers
 */
export const githubHandlers = [
  // GET /user/repos
  http.get("https://api.github.com/user/repos", () => {
    return HttpResponse.json(mockRepositories, {
      headers: {
        "x-ratelimit-limit": "5000",
        "x-ratelimit-remaining": "4950",
        "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
      },
    });
  }),

  // GET /repos/:owner/:repo/security-advisories
  http.get("https://api.github.com/repos/:owner/:repo/security-advisories", () => {
    return HttpResponse.json(mockSecurityAdvisories);
  }),

  // GET /repos/:owner/:repo/dependabot/alerts
  http.get("https://api.github.com/repos/:owner/:repo/dependabot/alerts", () => {
    return HttpResponse.json(mockDependabotAlerts);
  }),

  // GET /repos/:owner/:repo/pulls
  http.get("https://api.github.com/repos/:owner/:repo/pulls", () => {
    return HttpResponse.json(mockPullRequests);
  }),

  // GET /repos/:owner/:repo/commits
  http.get("https://api.github.com/repos/:owner/:repo/commits", () => {
    return HttpResponse.json(mockCommits);
  }),

  // GET /repos/:owner/:repo/actions/runs
  http.get("https://api.github.com/repos/:owner/:repo/actions/runs", () => {
    return HttpResponse.json({ workflow_runs: mockWorkflowRuns });
  }),

  // GET /rate_limit
  http.get("https://api.github.com/rate_limit", () => {
    return HttpResponse.json(mockRateLimit);
  }),
];
