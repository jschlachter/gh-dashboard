# Quickstart Guide: GitHub Repository Management Dashboard

**Last Updated**: December 27, 2025  
**Target Audience**: Developers implementing the feature  
**Prerequisites**: Node.js 18+, pnpm, GitHub account

---

## 1. Setup & Dependencies

### Install Required Packages

```bash
# Core dependencies
pnpm add next-auth@beta @octokit/rest date-fns recharts @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities

# shadcn/ui components (if not already installed)
pnpm dlx shadcn-ui@latest init
pnpm dlx shadcn-ui@latest add button card dialog sheet skeleton alert select

# Development dependencies
pnpm add -D msw @types/node
```

**Dependency Justification (per Constitution):**
- `next-auth@beta`: OAuth authentication (v5 for App Router support)
- `@octokit/rest`: Official GitHub REST API client
- `date-fns`: Date formatting/manipulation for trend aggregation
- `recharts`: Data visualization for commit/PR/workflow charts (~50KB gzipped)
- `@dnd-kit/*`: Drag-and-drop for tile reordering (~25KB gzipped, accessible)
- `msw`: API mocking for integration tests

---

## 2. Environment Configuration

### Create `.env.local`

```bash
# GitHub OAuth (from https://github.com/settings/developers)
GITHUB_CLIENT_ID=your_client_id_here
GITHUB_CLIENT_SECRET=your_client_secret_here

# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your_random_secret_here # Generate: openssl rand -base64 32

# Optional: Historical data file path
HISTORICAL_DATA_PATH=.data/github-history.json
```

### Register GitHub OAuth App

1. Go to https://github.com/settings/developers
2. Click "New OAuth App"
3. Fill in:
   - **Application name**: GitHub Dashboard (Dev)
   - **Homepage URL**: `http://localhost:3000`
   - **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
4. Copy Client ID and generate Client Secret
5. Paste into `.env.local`

---

## 3. Project Structure

### Create Required Directories

```bash
mkdir -p src/app/api/auth/[...nextauth]
mkdir -p src/app/api/github
mkdir -p src/app/api/layout
mkdir -p src/app/dashboard
mkdir -p src/app/components/tiles
mkdir -p src/lib
mkdir -p src/hooks
mkdir -p src/types
mkdir -p tests/{unit,integration,e2e}
mkdir -p .data # For historical data persistence (gitignored)
```

### Update `.gitignore`

```gitignore
# Add to existing .gitignore
.env.local
.data/
```

---

## 4. Core Implementation Steps

### Step 1: Authentication (NextAuth Setup)

**File**: `src/app/api/auth/[...nextauth]/route.ts`

```typescript
import NextAuth from 'next-auth';
import GitHubProvider from 'next-auth/providers/github';

export const authOptions = {
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: 'read:user repo read:org', // Required for repo access
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token;
      }
      return token;
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken;
      return session;
    },
  },
};

export const { GET, POST } = NextAuth(authOptions);
```

**File**: `src/types/next-auth.d.ts` (extend NextAuth types)

```typescript
import 'next-auth';

declare module 'next-auth' {
  interface Session {
    accessToken?: string;
  }
}
```

---

### Step 2: GitHub API Client

**File**: `src/lib/github-client.ts`

```typescript
import { Octokit } from '@octokit/rest';

export function createGitHubClient(accessToken: string) {
  return new Octokit({ auth: accessToken });
}

export async function getRateLimitInfo(octokit: Octokit) {
  const { data } = await octokit.rateLimit.get();
  return {
    limit: data.rate.limit,
    remaining: data.rate.remaining,
    reset: new Date(data.rate.reset * 1000).toISOString(),
    used: data.rate.used,
  };
}
```

---

### Step 3: Caching Layer

**File**: `src/lib/cache.ts`

```typescript
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

class GitHubDataCache {
  private cache = new Map<string, CacheEntry<any>>();
  private readonly DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes

  async get<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    const entry = this.cache.get(key);
    const now = Date.now();

    if (entry && now - entry.timestamp < entry.ttl) {
      return entry.data as T;
    }

    const data = await fetcher();
    this.cache.set(key, { data, timestamp: now, ttl: this.DEFAULT_TTL });
    return data;
  }

  invalidate(key: string) {
    this.cache.delete(key);
  }

  clear() {
    this.cache.clear();
  }
}

export const cache = new GitHubDataCache();
```

---

### Step 4: API Route Example (Repositories)

**File**: `src/app/api/github/repositories/route.ts`

```typescript
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { createGitHubClient, getRateLimitInfo } from '@/lib/github-client';
import { cache } from '@/lib/cache';

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  
  if (!session?.accessToken) {
    return Response.json(
      { error: 'Unauthorized', message: 'You must be logged in' },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const refresh = searchParams.get('refresh') === 'true';
  
  if (refresh) {
    cache.invalidate('repositories');
  }

  try {
    const octokit = createGitHubClient(session.accessToken);
    
    const repositories = await cache.get('repositories', async () => {
      const { data } = await octokit.repos.listForAuthenticatedUser({
        per_page: 100,
        sort: 'updated',
      });
      return data;
    });

    const rateLimit = await getRateLimitInfo(octokit);

    return Response.json({
      data: repositories.map(repo => ({
        id: repo.id,
        name: repo.name,
        fullName: repo.full_name,
        owner: {
          login: repo.owner.login,
          avatarUrl: repo.owner.avatar_url,
        },
        description: repo.description,
        isPrivate: repo.private,
        url: repo.html_url,
        pushedAt: repo.pushed_at,
      })),
      metadata: {
        totalCount: repositories.length,
        lastUpdated: new Date().toISOString(),
        rateLimit,
      },
    });
  } catch (error: any) {
    if (error.status === 403 && error.message.includes('rate limit')) {
      return Response.json(
        { error: 'RateLimitExceeded', message: 'GitHub API rate limit exceeded' },
        { status: 429 }
      );
    }

    return Response.json(
      { error: 'GitHubAPIError', message: 'Failed to fetch repositories' },
      { status: 500 }
    );
  }
}
```

**Repeat for other endpoints**: `/api/github/security`, `/api/github/pull-requests`, `/api/github/commits`, `/api/github/workflows` (follow same pattern).

---

### Step 5: Dashboard Page (Server Component)

**File**: `src/app/dashboard/page.tsx`

```typescript
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import DashboardGrid from '@/app/components/DashboardGrid';

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/api/auth/signin');
  }

  // Fetch initial data (or use Suspense with loading.tsx)
  return (
    <div className="container mx-auto p-6">
      <h1 className="text-3xl font-bold mb-6">GitHub Dashboard</h1>
      <DashboardGrid />
    </div>
  );
}
```

**File**: `src/app/dashboard/loading.tsx`

```typescript
import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardLoading() {
  return (
    <div className="container mx-auto p-6">
      <Skeleton className="h-10 w-64 mb-6" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-48 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}
```

---

### Step 6: Dashboard Grid (Client Component with Drag-and-Drop)

**File**: `src/app/components/DashboardGrid.tsx`

```typescript
'use client';

import { useState, useEffect } from 'react';
import { DndContext, closestCenter, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, rectSortingStrategy } from '@dnd-kit/sortable';
import SecurityTile from './tiles/SecurityTile';
import PullRequestTile from './tiles/PullRequestTile';
import CommitTile from './tiles/CommitTile';
import RepositoriesTile from './tiles/RepositoriesTile';
// ... import other tiles

const DEFAULT_TILE_ORDER = ['repositories', 'security', 'dependabot', 'pull-requests', 'commits', 'workflows'];

export default function DashboardGrid() {
  const [tileOrder, setTileOrder] = useState(DEFAULT_TILE_ORDER);

  useEffect(() => {
    // Load saved layout from localStorage
    const saved = localStorage.getItem('dashboard-layout');
    if (saved) {
      const layout = JSON.parse(saved);
      setTileOrder(layout.tileOrder);
    }
  }, []);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setTileOrder((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        
        // Persist to localStorage
        localStorage.setItem('dashboard-layout', JSON.stringify({ tileOrder: newOrder }));
        
        return newOrder;
      });
    }
  };

  const renderTile = (tileId: string) => {
    switch (tileId) {
      case 'repositories':
        return <RepositoriesTile key={tileId} />;
      case 'security':
        return <SecurityTile key={tileId} />;
      case 'pull-requests':
        return <PullRequestTile key={tileId} />;
      case 'commits':
        return <CommitTile key={tileId} />;
      // ... other tiles
      default:
        return null;
    }
  };

  return (
    <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={tileOrder} strategy={rectSortingStrategy}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tileOrder.map(renderTile)}
        </div>
      </SortableContext>
    </DndContext>
  );
}
```

---

### Step 7: Example Tile Component

**File**: `src/app/components/tiles/SecurityTile.tsx`

```typescript
'use client';

import { useState, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function SecurityTile() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: 'security' });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  useEffect(() => {
    fetch('/api/github/security')
      .then(res => res.json())
      .then(data => {
        setData(data);
        setLoading(false);
      })
      .catch(err => {
        setError(err);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <Card ref={setNodeRef} style={style} {...attributes} {...listeners}>
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card ref={setNodeRef} style={style} {...attributes} {...listeners}>
        <Alert variant="destructive">
          <AlertDescription>Failed to load security data</AlertDescription>
        </Alert>
      </Card>
    );
  }

  return (
    <Card ref={setNodeRef} style={style} {...attributes} {...listeners} className="cursor-move">
      <CardHeader>
        <CardTitle>Security Advisories</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span>Critical:</span>
            <span className="font-bold text-red-500">{data.summary.advisories.critical}</span>
          </div>
          <div className="flex justify-between">
            <span>High:</span>
            <span className="font-bold text-orange-500">{data.summary.advisories.high}</span>
          </div>
          {/* ... other severity levels */}
        </div>
      </CardContent>
    </Card>
  );
}
```

**Repeat for other tiles**: `DependabotTile.tsx`, `PullRequestTile.tsx`, `CommitTile.tsx`, `WorkflowTile.tsx`, `RepositoriesTile.tsx` (follow same pattern).

**File**: `src/app/components/tiles/RepositoriesTile.tsx` (Repositories List Tile)

```typescript
'use client';

import { useState, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export default function RepositoriesTile() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: 'repositories' });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  useEffect(() => {
    fetch('/api/github/repositories')
      .then(res => res.json())
      .then(data => {
        setData(data);
        setLoading(false);
      })
      .catch(err => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Card ref={setNodeRef} style={style} {...attributes} {...listeners}>
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16" />
        </CardContent>
      </Card>
    );
  }

  const repositories = data?.data || [];
  const filteredRepos = repositories.filter(repo =>
    repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    repo.owner.login.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <Card 
        ref={setNodeRef} 
        style={style} 
        {...attributes} 
        {...listeners} 
        className="cursor-move"
        onClick={() => setModalOpen(true)}
      >
        <CardHeader>
          <CardTitle>Repositories</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span>Total:</span>
              <span className="font-bold">{repositories.length}</span>
            </div>
            <div className="flex justify-between">
              <span>Private:</span>
              <span className="font-bold">{repositories.filter(r => r.isPrivate).length}</span>
            </div>
            <div className="flex justify-between">
              <span>Public:</span>
              <span className="font-bold">{repositories.filter(r => !r.isPrivate).length}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>All Repositories</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Search repositories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="mb-4"
          />
          <div className="space-y-3">
            {filteredRepos.map(repo => (
              <Card key={repo.id} className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <a 
                      href={repo.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-lg font-semibold hover:underline"
                    >
                      {repo.fullName}
                    </a>
                    {repo.description && (
                      <p className="text-sm text-muted-foreground mt-1">{repo.description}</p>
                    )}
                    <div className="flex gap-2 mt-2">
                      <Badge variant={repo.isPrivate ? 'secondary' : 'outline'}>
                        {repo.isPrivate ? 'Private' : 'Public'}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Updated: {new Date(repo.pushedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
```

---

## 5. Testing Setup

### Unit Tests (Jest + React Testing Library)

**File**: `tests/unit/lib/cache.test.ts`

```typescript
import { cache } from '@/lib/cache';

describe('GitHubDataCache', () => {
  afterEach(() => {
    cache.clear();
  });

  it('should cache data with TTL', async () => {
    let fetchCount = 0;
    const fetcher = async () => {
      fetchCount++;
      return { data: 'test' };
    };

    const result1 = await cache.get('key', fetcher);
    const result2 = await cache.get('key', fetcher);

    expect(result1).toEqual({ data: 'test' });
    expect(result2).toEqual({ data: 'test' });
    expect(fetchCount).toBe(1); // Should only fetch once
  });

  it('should invalidate cache on manual refresh', async () => {
    // ... test cache.invalidate()
  });
});
```

### Integration Tests (MSW)

**File**: `tests/integration/api/github.test.ts`

```typescript
import { setupServer } from 'msw/node';
import { rest } from 'msw';

const server = setupServer(
  rest.get('https://api.github.com/user/repos', (req, res, ctx) => {
    return res(ctx.json([{ id: 1, name: 'repo-1', full_name: 'user/repo-1' }]));
  })
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

test('GET /api/github/repositories returns cached data', async () => {
  // Mock session
  // Test API route
  // Verify response matches contract
});
```

### E2E Tests (Playwright)

**File**: `tests/e2e/dashboard.spec.ts`

```typescript
import { test, expect } from '@playwright/test';

test('user can view and rearrange dashboard tiles', async ({ page }) => {
  // Navigate to dashboard
  await page.goto('/dashboard');
  
  // Verify tiles are visible
  await expect(page.locator('text=Security Advisories')).toBeVisible();
  
  // Drag-and-drop test
  // ... (Playwright drag-and-drop API)
  
  // Verify layout persists after refresh
  await page.reload();
  // ... assertions
});
```

---

## 6. Development Workflow

### Start Dev Server

```bash
pnpm dev
```

Visit: http://localhost:3000

### Run Tests

```bash
# Unit + integration tests
pnpm test

# E2E tests
pnpm test:e2e

# Coverage report
pnpm test --coverage
```

### Build for Production

```bash
pnpm build
pnpm start
```

### Lint & Format

```bash
pnpm lint
pnpm format # (if prettier configured)
```

---

## 7. Deployment (Vercel)

### Prerequisites
- GitHub OAuth app configured with production callback URL
- Environment variables set in Vercel dashboard

### Steps

1. Push code to GitHub repository
2. Import project in Vercel dashboard
3. Set environment variables:
   - `GITHUB_CLIENT_ID`
   - `GITHUB_CLIENT_SECRET`
   - `NEXTAUTH_URL` (e.g., `https://your-app.vercel.app`)
   - `NEXTAUTH_SECRET`
4. Deploy

**GitHub OAuth Update**: Add production callback URL: `https://your-app.vercel.app/api/auth/callback/github`

---

## 8. Troubleshooting

### Issue: "Unauthorized" Error
- **Cause**: Invalid or expired session
- **Fix**: Re-authenticate via `/api/auth/signin`

### Issue: Rate Limit Exceeded
- **Cause**: Too many GitHub API calls
- **Fix**: Wait for reset time (shown in error message), or use cached data

### Issue: Tiles Not Reordering
- **Cause**: localStorage blocked or drag handlers not attached
- **Fix**: Check browser console, verify `useSortable` hooks

### Issue: Charts Not Rendering
- **Cause**: Missing `recharts` dependency or invalid data format
- **Fix**: Verify installation, check data shape matches chart API

---

## 9. Next Steps

After completing the quickstart:

1. **Implement remaining tiles**: Security, Dependabot, PRs, Commits, Workflows
2. **Add modal drill-downs**: Use shadcn Dialog/Sheet for detailed views
3. **Historical data persistence**: Implement `historical-data.ts` file storage
4. **Write tests**: Achieve ≥80% coverage per Constitution
5. **Accessibility audit**: Run axe DevTools, verify keyboard navigation
6. **Performance audit**: Run Lighthouse, verify <200KB main bundle
7. **Dark mode testing**: Verify all components in both themes
8. **Deploy to staging**: Test with real GitHub data

---

## 10. Reference Links

- [NextAuth.js Docs](https://next-auth.js.org/)
- [Octokit REST API](https://octokit.github.io/rest.js/)
- [dnd-kit Documentation](https://docs.dndkit.com/)
- [Recharts Examples](https://recharts.org/en-US/examples)
- [shadcn/ui Components](https://ui.shadcn.com/)
- [GitHub API Reference](https://docs.github.com/en/rest)

---

**Phase 1 (Part 3) Complete** ✅  
Quickstart guide created. Next: Update agent context.
