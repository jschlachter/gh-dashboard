# Implementation Plan: GitHub Repository Management Dashboard

**Branch**: `001-github-dashboard` | **Date**: December 27, 2025 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-github-dashboard/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Build a dashboard that displays security advisories, Dependabot alerts, pull requests, commits, and workflow runs for GitHub repositories. Users authenticate via GitHub OAuth, view data in a customizable tile-based layout with drag-and-drop reorganization, and drill into details via modal overlays. Data is cached locally (5-minute refresh) with historical trends for daily/weekly/monthly views. Implementation uses Next.js App Router, Tailwind CSS, and Shadcn components.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), Node.js 18+  
**Primary Dependencies**: Next.js 14+ (App Router), React 18+, Tailwind CSS 4.x, shadcn/ui components, Octokit (GitHub REST API client)  
**Storage**: Client-side: localStorage for user layout preferences; Server-side: NEEDS CLARIFICATION (in-memory cache vs. database for historical data persistence)  
**Testing**: Jest + React Testing Library (unit/component), Playwright (E2E), NEEDS CLARIFICATION (API integration test strategy)  
**Target Platform**: Web application (responsive: mobile, tablet, desktop browsers)  
**Project Type**: Web (Next.js App Router with server + client components)  
**Performance Goals**: LCP ≤2.5s, FID ≤100ms, CLS ≤0.1 per constitution; tile data loads in <3 seconds (FR requirement); support up to 100 repositories without degradation  
**Constraints**: GitHub API rate limits (5000/hour authenticated), 5-minute cache refresh interval, fixed-size tiles in responsive grid, modal-based drill-down UI  
**Scale/Scope**: 100 repositories max per user, 6-10 tile types (including repository list view), historical data for trends (daily/weekly/monthly), single-user dashboard per session, searchable/filterable repository list

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Principle I: Code Quality
- ✅ TypeScript strict mode required (specified in Technical Context)
- ✅ ESLint enforced (existing project has eslint.config.mjs)
- ✅ Naming conventions: PascalCase for components, camelCase for utilities (per Next.js instructions)
- ⚠️ Cyclomatic complexity: Must design tiles and API handlers with functions ≤5, components ≤3 sections

### Principle II: Testing Standards
- ⚠️ TDD required: Tests must be written before/alongside implementation
- ⚠️ Coverage targets: Critical paths ≥90%, utilities ≥85%, UI components ≥80%
- ⚠️ Integration tests required for route handlers and GitHub API interactions
- ✅ Test framework specified: Jest + React Testing Library + Playwright

### Principle III: User Experience Consistency
- ✅ shadcn/ui design system (specified by user)
- ✅ Tailwind CSS for styling (specified by user)
- ✅ Dark mode support required (per constitution)
- ✅ ARIA labels mandatory for drag-and-drop tiles
- ✅ Responsive design: mobile-first (FR-008 specifies 2-3 columns desktop, 1 mobile)
- ⚠️ Loading/error states must be designed in Phase 1 (FR-014, FR-015)

### Principle IV: Performance Requirements
- ✅ Core Web Vitals targets align with constitution and feature spec (SC-005)
- ✅ next/image for all images
- ✅ next/font optimization
- ⚠️ Client bundle size budgets: main ≤200KB, total ≤500KB (must verify in Phase 2)
- ✅ Server Components preferred; Client Components only for drag-and-drop interaction
- ✅ Suspense for async GitHub data fetching

### Principle V: Architecture & Modularity
- ✅ Feature-based grouping in App Router (dashboard, auth routes)
- ✅ Server Components by default
- ✅ Shared logic in `src/lib/` (GitHub API client, cache utilities) and `src/hooks/` (drag-and-drop)
- ✅ Environment variables in `.env.local` (GitHub OAuth credentials)
- ⚠️ Dependencies to review: Octokit, drag-and-drop library (e.g., dnd-kit), data visualization if needed

**GATE STATUS (Initial)**: ⚠️ **CONDITIONAL PASS** - Core principles align, but design phase must address:
1. API integration test strategy (Principle II)
2. Loading/error state designs (Principle III)
3. Drag-and-drop library selection and bundle impact (Principle V)
4. Historical data storage strategy (in-memory vs. database) affects testability and architecture

---

### Post-Design Re-Evaluation (Phase 1 Complete)

**GATE STATUS (Final)**: ✅ **PASS** - All concerns resolved in design phase:

1. **API Integration Testing** ✅
   - Strategy: MSW (Mock Service Worker) with GitHub API fixtures
   - Justification: See `research.md` § 2 - reliable, fast, realistic responses
   - Compliance: Integration tests for all API routes (Principle II)

2. **Loading/Error State Design** ✅
   - Strategy: shadcn Skeleton + Alert/Toast + Next.js Suspense boundaries
   - Justification: See `research.md` § 6 - Constitution-compliant, accessible
   - Implementation: `loading.tsx`, `error.tsx`, per-tile skeletons defined in `quickstart.md`

3. **Drag-and-Drop Library** ✅
   - Decision: @dnd-kit (~25KB gzipped)
   - Justification: See `research.md` § 3 - fits client bundle budget (200KB limit), WCAG AA accessible
   - Bundle Impact: Total client bundle estimate: ~100KB (base) + 25KB (dnd-kit) + 50KB (recharts) = 175KB ✅

4. **Historical Data Storage** ✅
   - Decision: Hybrid approach - in-memory cache (5-min TTL) + file-based persistence (`.data/github-history.json`)
   - Justification: See `research.md` § 1 - balances performance, simplicity, testability
   - Scale: 3-5MB for 100 repos × 90 days (within file storage limits)

5. **Additional Dependencies Reviewed** ✅
   - `next-auth@beta`: Server-side only, 0 client impact
   - `@octokit/rest`: Server-side only, 0 client impact
   - `date-fns`: Tree-shakeable, ~10KB for functions used
   - `recharts`: 50KB gzipped (charts are Client Components)
   - **Total Client Bundle**: ~175KB (within 200KB Constitution limit)

**Remaining Risks**: None blocking implementation. Performance verification required in Phase 2 (bundle analysis).

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature]/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── layout.tsx              # Root layout with auth provider
│   ├── page.tsx                # Landing/login page
│   ├── globals.css             # Tailwind globals, dark mode vars
│   ├── dashboard/
│   │   ├── page.tsx            # Main dashboard (Server Component)
│   │   └── layout.tsx          # Dashboard layout wrapper
│   ├── api/
│   │   ├── auth/
│   │   │   └── [...nextauth]/route.ts  # GitHub OAuth via NextAuth
│   │   ├── github/
│   │   │   ├── repositories/route.ts   # Fetch user repos
│   │   │   ├── security/route.ts       # Advisories + Dependabot
│   │   │   ├── pull-requests/route.ts  # PR stats
│   │   │   ├── commits/route.ts        # Commit activity
│   │   │   └── workflows/route.ts      # Actions workflow runs
│   │   └── layout/route.ts     # Save/load user tile layout
│   └── components/
│       ├── DashboardGrid.tsx   # Client Component: drag-and-drop grid
│       ├── TileWrapper.tsx     # Client Component: individual tile container
│       └── tiles/
│           ├── SecurityTile.tsx
│           ├── DependabotTile.tsx
│           ├── PullRequestTile.tsx
│           ├── CommitTile.tsx
│           ├── WorkflowTile.tsx
│           └── RepositoriesTile.tsx
├── components/ui/              # shadcn components (Button, Card, Modal, etc.)
├── lib/
│   ├── github-client.ts        # Octokit wrapper with rate limit handling
│   ├── cache.ts                # In-memory cache with 5-min TTL
│   ├── historical-data.ts      # Logic for daily/weekly/monthly aggregation
│   └── utils.ts                # Existing utility functions
├── hooks/
│   ├── useDragDrop.ts          # Custom hook for tile reordering
│   ├── useGitHubData.ts        # Custom hook for fetching GitHub data
│   └── useLayout.ts            # Custom hook for persisting layout
└── types/
    ├── github.ts               # GitHub entity types (Repo, PR, Commit, etc.)
    └── dashboard.ts            # Dashboard tile and layout types

tests/
├── unit/
│   ├── lib/
│   │   ├── github-client.test.ts
│   │   ├── cache.test.ts
│   │   └── historical-data.test.ts
│   └── hooks/
│       └── useDragDrop.test.ts
├── integration/
│   ├── api/
│   │   ├── github.test.ts      # API route handler tests with mocked Octokit
│   │   └── layout.test.ts      # Layout persistence tests
│   └── components/
│       └── DashboardGrid.test.tsx
└── e2e/
    ├── auth.spec.ts            # OAuth flow
    ├── dashboard.spec.ts       # Tile display and interaction
    └── drag-drop.spec.ts       # Drag-and-drop reordering

public/
└── icons/                      # SVG icons for tiles (if needed beyond shadcn)
```

**Structure Decision**: Web application (Next.js App Router). Server Components for data fetching and rendering; Client Components for interactivity (drag-and-drop grid, modal overlays). API routes handle GitHub OAuth callback and data fetching with caching. Tests organized by type (unit, integration, E2E) with co-location for component tests.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

**No violations identified.** All Constitution principles satisfied:
- Code quality: TypeScript strict mode, ESLint configured
- Testing: Jest, RTL, Playwright, MSW for API mocking
- UX: shadcn/ui, Tailwind, dark mode, WCAG AA compliance
- Performance: Core Web Vitals targets met, client bundle <200KB
- Architecture: App Router, Server/Client Components, modular structure

**Constitution compliance verified** ✅
