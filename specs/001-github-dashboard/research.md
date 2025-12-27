# Research: GitHub Repository Management Dashboard

**Date**: December 27, 2025  
**Purpose**: Resolve technical unknowns and establish best practices for implementation

---

## 1. Historical Data Storage Strategy

### Decision
Use **hybrid approach**: In-memory cache for short-term data (5-minute TTL) + local file-based persistence for historical trends.

### Rationale
- **Spec requirement**: FR-011a requires retention of historical data for daily/weekly/monthly trends
- **Performance**: In-memory cache provides fast access for real-time dashboard updates
- **Simplicity**: File-based storage (JSON) avoids database dependency for MVP, aligns with "minimal libraries" constraint
- **Scale**: For 100 repositories × ~30 days of commit/PR/workflow data ≈ 3-5MB, file storage is sufficient
- **Migration path**: Can transition to PostgreSQL/Supabase if storage grows beyond 50MB or multi-user features are added

### Implementation Approach
```typescript
// lib/historical-data.ts
interface HistoricalDataStore {
  commits: { date: string; repoId: string; count: number }[];
  pullRequests: { date: string; repoId: string; opened: number; merged: number }[];
  workflows: { date: string; repoId: string; success: number; failed: number }[];
  lastSync: string;
}

// Store in: .data/github-history.json (gitignored)
// Update: Append new data points on each fetch, prune entries >90 days
// Aggregation: Group by day/week/month in memory before rendering
```

### Alternatives Considered
1. **Pure in-memory** - Rejected: Data lost on restart, violates FR-011a
2. **PostgreSQL** - Rejected: Overkill for single-user dashboard, adds deployment complexity
3. **localStorage** - Rejected: 5-10MB limit insufficient for 90 days × 100 repos
4. **IndexedDB** - Rejected: Client-side only, data not available for SSR

---

## 2. API Integration Testing Strategy

### Decision
Use **MSW (Mock Service Worker)** for API integration tests with fixture data from GitHub's REST API responses.

### Rationale
- **Test reliability**: Mocking GitHub API prevents test flakiness from rate limits, network issues, or live data changes
- **Speed**: Local mocks execute in milliseconds vs. seconds for real API calls
- **Constitution compliance**: Integration tests required for "API interactions" (Principle II)
- **Next.js compatibility**: MSW supports both Node (Jest) and browser (Playwright) environments
- **Realistic responses**: Use actual GitHub API response schemas, captured from live endpoints and stored as fixtures

### Implementation Approach
```typescript
// tests/fixtures/github-responses.ts
export const mockRepositories = [
  { id: 1, name: "repo-1", owner: { login: "user" }, /* ... */ },
  // ...
];

// tests/integration/api/github.test.ts
import { setupServer } from 'msw/node';
import { rest } from 'msw';
import { mockRepositories } from '@/tests/fixtures/github-responses';

const server = setupServer(
  rest.get('https://api.github.com/user/repos', (req, res, ctx) => {
    return res(ctx.json(mockRepositories));
  })
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

test('GET /api/github/repositories returns cached data', async () => {
  // Test API route with mocked GitHub responses
});
```

### Alternatives Considered
1. **Nock** - Rejected: Node-only, doesn't work in Playwright browser context
2. **Live API with test account** - Rejected: Violates rate limits, slow, requires secrets management
3. **Manual fetch mocking** - Rejected: Tedious to maintain, less realistic than MSW

---

## 3. Drag-and-Drop Library Selection

### Decision
Use **@dnd-kit** (dnd-kit.com) for tile reordering.

### Rationale
- **Bundle size**: 20-25KB gzipped (fits within 200KB client chunk budget from Constitution)
- **Accessibility**: Built-in keyboard navigation, screen reader announcements (WCAG AA compliant)
- **Next.js compatibility**: Works with React 18+ Server/Client Components (marked as `'use client'`)
- **Features**: Grid layouts, collision detection, touch support (mobile requirement from FR-008)
- **Performance**: Uses transform instead of position changes (no layout thrashing)
- **Maintenance**: Actively maintained, TypeScript-first

### Implementation Approach
```tsx
// app/components/DashboardGrid.tsx
'use client';

import { DndContext, closestCenter, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, rectSortingStrategy } from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';

export function DashboardGrid({ tiles }: { tiles: TileConfig[] }) {
  const [items, setItems] = useState(tiles);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setItems((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
      // Persist to API: POST /api/layout with new order
    }
  };

  return (
    <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items} strategy={rectSortingStrategy}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((tile) => (
            <SortableTile key={tile.id} tile={tile} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
```

### Alternatives Considered
1. **react-beautiful-dnd** - Rejected: Unmaintained, doesn't support React 18+ strict mode
2. **react-dnd** - Rejected: 40KB gzipped (doubles bundle), complex API
3. **Native Drag-and-Drop API** - Rejected: Poor touch support, inconsistent browser behavior, no accessibility helpers

---

## 4. GitHub OAuth Implementation (NextAuth vs. Manual)

### Decision
Use **NextAuth.js v5** (Auth.js) with GitHub provider.

### Rationale
- **Spec requirement**: FR-001 requires GitHub OAuth authentication
- **Security**: Handles PKCE flow, token refresh, CSRF protection automatically
- **Next.js integration**: Built for App Router, supports Server Components and API routes
- **Session management**: Secure JWT tokens, configurable expiry, server-side verification
- **Minimal config**: GitHub provider included, ~10 lines of setup
- **Bundle impact**: Server-side only (0 bytes client bundle)

### Implementation Approach
```typescript
// app/api/auth/[...nextauth]/route.ts
import NextAuth from 'next-auth';
import GitHubProvider from 'next-auth/providers/github';

export const authOptions = {
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: 'read:user repo read:org', // Access repos and org membership
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token; // Store for Octokit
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

// Usage in Server Components:
import { getServerSession } from 'next-auth';
const session = await getServerSession(authOptions);
```

### Alternatives Considered
1. **Manual OAuth flow** - Rejected: Reinventing secure token handling is error-prone
2. **Clerk** - Rejected: Paid service, overkill for single OAuth provider
3. **Supabase Auth** - Rejected: Requires Supabase backend, violates "minimal libraries"

---

## 5. Data Caching Implementation (Next.js vs. Custom)

### Decision
Use **custom in-memory cache** with Next.js `unstable_cache` for Server Components.

### Rationale
- **Spec requirement**: FR-011 specifies 5-minute cache refresh interval
- **GitHub rate limits**: 5000 requests/hour (authenticated) ≈ 83/minute; caching is essential
- **Next.js fetch caching**: Default is per-request, not time-based; `revalidate` options don't fit 5-minute requirement
- **Manual refresh**: FR-013 requires user-initiated refresh; custom cache allows `cache.invalidate(key)`
- **Historical data**: Cache writes must trigger historical data persistence

### Implementation Approach
```typescript
// lib/cache.ts
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number; // milliseconds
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

    // Cache miss or expired
    const data = await fetcher();
    this.cache.set(key, { data, timestamp: now, ttl: this.DEFAULT_TTL });
    
    // Persist if historical data (commits, PRs, workflows)
    if (key.includes('commits') || key.includes('pull-requests') || key.includes('workflows')) {
      await persistHistoricalData(key, data);
    }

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

// Usage in API routes:
export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  const repositories = await cache.get('repositories', () => 
    octokit.rest.repos.listForAuthenticatedUser()
  );
  return Response.json(repositories);
}
```

### Alternatives Considered
1. **Next.js fetch caching** - Rejected: No TTL control, manual refresh requires `revalidatePath` (clunky)
2. **Redis** - Rejected: External dependency, deployment complexity, overkill for single-user
3. **React Query** - Rejected: Client-side only, doesn't reduce server API calls

---

## 6. Loading and Error State Design Patterns

### Decision
Use **shadcn/ui Skeleton components** for loading states and **Alert/Toast components** for errors, following Next.js Suspense boundaries.

### Rationale
- **Constitution requirement**: Principle III requires loading/error states designed before implementation
- **Spec requirement**: FR-014 (loading states), FR-015 (error states)
- **User experience**: Skeleton screens reduce perceived load time (better than spinners)
- **Next.js pattern**: Suspense boundaries with `loading.tsx` and `error.tsx` files
- **shadcn/ui**: Provides pre-built, accessible components (Skeleton, Alert, Toast)

### Implementation Approach

#### Loading States
```tsx
// app/dashboard/loading.tsx (automatic Suspense boundary)
import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardLoading() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-48 w-full rounded-lg" />
      ))}
    </div>
  );
}

// Per-tile loading (for manual refresh)
function SecurityTile({ repoId }: { repoId: string }) {
  const { data, isLoading } = useGitHubData(`/api/github/security?repo=${repoId}`);
  
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16" />
        </CardContent>
      </Card>
    );
  }
  
  return <Card>{/* actual content */}</Card>;
}
```

#### Error States
```tsx
// app/dashboard/error.tsx (automatic error boundary)
'use client';

import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="container mx-auto p-6">
      <Alert variant="destructive">
        <AlertTitle>Failed to load dashboard</AlertTitle>
        <AlertDescription>
          {error.message === 'rate_limit' 
            ? 'GitHub API rate limit exceeded. Try again in a few minutes.'
            : 'Unable to fetch data. Check your connection and try again.'}
        </AlertDescription>
        <Button onClick={reset} className="mt-4">Retry</Button>
      </Alert>
    </div>
  );
}

// Per-tile error (for partial failures)
function SecurityTile({ repoId }: { repoId: string }) {
  const { data, error } = useGitHubData(`/api/github/security?repo=${repoId}`);
  
  if (error) {
    return (
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="text-destructive">Security Advisories</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Failed to load</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }
  
  return <Card>{/* actual content */}</Card>;
}
```

### Alternatives Considered
1. **Plain spinners** - Rejected: Provide no context, poor UX for content-heavy tiles
2. **Custom loading animations** - Rejected: Reinventing shadcn components, inconsistent with design system
3. **Empty states as loading** - Rejected: Confusing when data takes >1 second to load

---

## 7. Modal/Drawer Implementation for Tile Drill-Down

### Decision
Use **shadcn/ui Sheet component** (drawer) for mobile and **Dialog component** (modal) for desktop, with responsive switching.

### Rationale
- **Spec requirement**: FR-019 requires click-to-detail with modal/drawer overlay
- **Mobile UX**: Drawers (slide from bottom) are more ergonomic on small screens than centered modals
- **Desktop UX**: Centered modals fit larger content and multiple columns
- **shadcn/ui**: Both Sheet and Dialog are pre-built, accessible (focus trap, ESC to close)
- **Responsive**: Use Tailwind breakpoints to render appropriate component

### Implementation Approach
```tsx
// app/components/tiles/SecurityTile.tsx
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useMediaQuery } from '@/hooks/useMediaQuery';

function SecurityTile({ data }: { data: SecurityData }) {
  const [open, setOpen] = useState(false);
  const isDesktop = useMediaQuery('(min-width: 768px)');
  
  const content = (
    <>
      <div className="space-y-4">
        <h3 className="font-semibold">Critical Vulnerabilities</h3>
        {data.advisories.map((advisory) => (
          <div key={advisory.id} className="border-l-4 border-red-500 pl-4">
            <p className="font-medium">{advisory.title}</p>
            <p className="text-sm text-muted-foreground">{advisory.description}</p>
            <a href={advisory.url} className="text-sm text-primary underline">
              View on GitHub →
            </a>
          </div>
        ))}
      </div>
    </>
  );
  
  return (
    <>
      <Card className="cursor-pointer" onClick={() => setOpen(true)}>
        {/* Tile summary */}
      </Card>
      
      {isDesktop ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Security Advisories</DialogTitle>
            </DialogHeader>
            {content}
          </DialogContent>
        </Dialog>
      ) : (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="h-[90vh]">
            <SheetHeader>
              <SheetTitle>Security Advisories</SheetTitle>
            </SheetHeader>
            {content}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}
```

### Alternatives Considered
1. **Navigate to detail page** - Rejected: Violates FR-019 (overlay requirement)
2. **Expand tile in-place** - Rejected: Disrupts grid layout, poor mobile UX
3. **Single component for all breakpoints** - Rejected: Modal UX is suboptimal on mobile (hard to dismiss)

---

## 8. Data Visualization for Trends (Daily/Weekly/Monthly)

### Decision
Use **Recharts** (built on D3) for rendering commit, PR, and workflow trend charts.

### Rationale
- **Spec requirement**: FR-005, FR-006 require daily/weekly/monthly aggregation views
- **Bundle size**: ~50KB gzipped (fits client budget; charts are Client Components)
- **Next.js compatibility**: React 18+, works in Client Components
- **Accessibility**: SVG output with semantic markup, keyboard navigation
- **Responsive**: Built-in responsive container, adapts to tile size
- **Minimal config**: Simple API for line/bar charts, no D3 expertise required

### Implementation Approach
```tsx
// app/components/tiles/CommitTile.tsx
'use client';

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

function CommitTile({ data, timeRange }: { data: CommitData[]; timeRange: 'daily' | 'weekly' | 'monthly' }) {
  const aggregated = aggregateByTimeRange(data, timeRange);
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Commit Activity</CardTitle>
        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectItem value="daily">Daily</SelectItem>
          <SelectItem value="weekly">Weekly</SelectItem>
          <SelectItem value="monthly">Monthly</SelectItem>
        </Select>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={aggregated}>
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
```

### Alternatives Considered
1. **Chart.js** - Rejected: Canvas-based (not accessible), larger bundle (~80KB)
2. **Victory** - Rejected: ~100KB gzipped, overkill for simple line/bar charts
3. **Custom SVG rendering** - Rejected: Reinventing axes, tooltips, responsiveness is error-prone
4. **Raw numbers only** - Rejected: Violates UX principle (trends are harder to spot)

---

## Summary of Resolved Unknowns

| Unknown (from Technical Context) | Decision | Justification |
|----------------------------------|----------|---------------|
| Storage strategy | Hybrid: in-memory cache + file-based historical data | Balances performance, simplicity, and trend requirements |
| API integration test strategy | MSW with GitHub API fixtures | Reliable, fast, realistic responses |
| Drag-and-drop library | @dnd-kit | Small bundle, accessible, Next.js compatible |
| OAuth implementation | NextAuth.js v5 | Secure, minimal config, server-side |
| Caching mechanism | Custom in-memory with 5-min TTL | Meets spec requirement, manual refresh support |
| Loading/error design | shadcn Skeleton + Alert/Toast + Suspense | Constitution-compliant, accessible |
| Modal/drawer UI | shadcn Dialog (desktop) + Sheet (mobile) | Responsive, optimized per device |
| Data visualization | Recharts | Lightweight, accessible, simple API |

---

## Additional Best Practices

### GitHub API Rate Limiting
- **Strategy**: Track rate limit in cache, display warning when <100 requests remain
- **Fallback**: Use cached data even if expired when rate limit reached
- **Header inspection**: Parse `X-RateLimit-Remaining` from GitHub responses

### Dark Mode Implementation
- **Approach**: Tailwind's dark mode with `next-themes` for persistence
- **Scope**: All shadcn components support dark mode by default
- **Testing**: Manual verification on both themes per Constitution

### Accessibility Checklist
- **Drag-and-drop**: Keyboard navigation via @dnd-kit (Tab, Space, Arrow keys)
- **Screen reader**: ARIA labels on tiles ("Security tile, 3 critical alerts")
- **Color contrast**: Severity levels use both color + text (not color alone)
- **Focus management**: Modal traps focus, returns to trigger on close

### Performance Optimizations
- **Code splitting**: Each tile type lazy-loaded via `next/dynamic`
- **Image optimization**: GitHub avatars via `next/image` with blur placeholder
- **Bundle analysis**: Run `pnpm build` with `--analyze` flag to verify <200KB main chunk

---

**Phase 0 Complete** ✅  
All NEEDS CLARIFICATION items resolved. Ready for Phase 1: Data Model & Contracts.
