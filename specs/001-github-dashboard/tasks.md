# Tasks: GitHub Repository Management Dashboard

**Input**: Design documents from `/specs/001-github-dashboard/`  
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Note**: Tasks are organized by user story to enable independent implementation and testing.

## Format: `- [ ] [ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story (e.g., US1, US2, US3) - omit for Setup/Foundational/Polish phases
- All paths are relative to repository root

---

## Phase 1: Setup (Shared Infrastructure) ✅

**Purpose**: Project initialization and dependencies

- [X] T001 Install dependencies: next-auth@beta, @octokit/rest, date-fns, recharts, @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities
- [X] T002 [P] Install shadcn/ui components: button, card, dialog, sheet, skeleton, alert, select
- [X] T003 [P] Install dev dependencies: msw, @types/node
- [X] T004 Create .env.local file with GitHub OAuth placeholders (GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, NEXTAUTH_URL, NEXTAUTH_SECRET)
- [X] T005 [P] Update .gitignore to exclude .env.local and .data/
- [X] T006 [P] Create directory structure: src/app/api/auth, src/app/api/github, src/app/api/layout, src/app/dashboard, src/app/components/tiles, src/lib, src/hooks, src/types, tests/{unit,integration,e2e}, .data/
- [X] T007 Register GitHub OAuth App and configure callback URL in GitHub settings

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story implementation

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T008 Create NextAuth configuration in src/app/api/auth/[...nextauth]/route.ts with GitHub provider
- [ ] T009 [P] Extend NextAuth types in src/types/next-auth.d.ts to include accessToken in session
- [ ] T010 [P] Create GitHub API client wrapper in src/lib/github-client.ts with Octokit and rate limit utilities
- [ ] T011 [P] Implement in-memory cache with 5-minute TTL in src/lib/cache.ts
- [ ] T012 [P] Create GitHub entity types in src/types/github.ts (Repository, SecurityAdvisory, DependabotAlert, PullRequest, Commit, WorkflowRun)
- [ ] T013 [P] Create dashboard entity types in src/types/dashboard.ts (TileConfig, DashboardLayout, RateLimitInfo)
- [ ] T014 Implement historical data persistence module in src/lib/historical-data.ts with file-based storage (.data/github-history.json)
- [ ] T015 [P] Create auth session helper utilities for API routes
- [ ] T016 [P] Setup MSW handlers for GitHub API mocking in tests/fixtures/github-responses.ts
- [ ] T017 [P] Configure MSW server for integration tests in tests/integration/setup.ts
- [ ] T018 Create root layout with auth provider in src/app/layout.tsx
- [ ] T019 [P] Create landing page in src/app/page.tsx with sign-in button
- [ ] T020 [P] Update globals.css with Tailwind 4.x config and dark mode variables

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - View Repository Security Overview (Priority: P1) 🎯 MVP

**Goal**: Display all security advisories and Dependabot alerts across repositories with severity grouping

**Independent Test**: User can log in, see security advisories and Dependabot alerts on dashboard, and identify critical issues

### Implementation for User Story 1

- [ ] T021 [P] [US1] Implement GET /api/github/repositories route in src/app/api/github/repositories/route.ts
- [ ] T022 [P] [US1] Implement GET /api/github/security route in src/app/api/github/security/route.ts (advisories + Dependabot alerts)
- [ ] T023 [US1] Create dashboard page (Server Component) in src/app/dashboard/page.tsx with auth check
- [ ] T024 [P] [US1] Create dashboard loading state in src/app/dashboard/loading.tsx with skeleton grid
- [ ] T025 [P] [US1] Create dashboard error boundary in src/app/dashboard/error.tsx
- [ ] T026 [US1] Create DashboardGrid Client Component in src/app/components/DashboardGrid.tsx with basic tile rendering (no drag-and-drop yet)
- [ ] T027 [P] [US1] Create SecurityTile component in src/app/components/tiles/SecurityTile.tsx with severity counts
- [ ] T028 [P] [US1] Create DependabotTile component in src/app/components/tiles/DependabotTile.tsx with severity counts
- [ ] T029 [US1] Implement useGitHubData custom hook in src/hooks/useGitHubData.ts for data fetching
- [ ] T030 [P] [US1] Add modal drill-down to SecurityTile using Dialog (desktop) and Sheet (mobile)
- [ ] T031 [P] [US1] Add modal drill-down to DependabotTile using Dialog (desktop) and Sheet (mobile)
- [ ] T032 [US1] Implement useMediaQuery hook in src/hooks/useMediaQuery.ts for responsive modal switching
- [ ] T033 [P] [US1] Add loading states (Skeleton) to SecurityTile
- [ ] T034 [P] [US1] Add loading states (Skeleton) to DependabotTile
- [ ] T035 [P] [US1] Add error states (Alert) to SecurityTile with retry button
- [ ] T036 [P] [US1] Add error states (Alert) to DependabotTile with retry button
- [ ] T037 [US1] Add manual refresh functionality to tiles

**Checkpoint**: User Story 1 complete - security dashboard is fully functional and independently testable

---

## Phase 4: User Story 2 - Monitor Pull Request Activity (Priority: P2)

**Goal**: Display PR statistics including open count, average age, merge rate, and trends across time periods

**Independent Test**: User can view PR statistics with daily/weekly/monthly trends and identify oldest PRs

### Implementation for User Story 2

- [ ] T038 [US2] Implement GET /api/github/pull-requests route in src/app/api/github/pull-requests/route.ts with aggregation
- [ ] T039 [P] [US2] Create PullRequestTile component in src/app/components/tiles/PullRequestTile.tsx
- [ ] T040 [P] [US2] Add Recharts line chart to PullRequestTile for trend visualization
- [ ] T041 [P] [US2] Add time range selector (daily/weekly/monthly) to PullRequestTile
- [ ] T042 [P] [US2] Add modal drill-down to PullRequestTile showing all open PRs with details
- [ ] T043 [P] [US2] Add loading states (Skeleton) to PullRequestTile
- [ ] T044 [P] [US2] Add error states (Alert) to PullRequestTile
- [ ] T045 [US2] Integrate PullRequestTile into DashboardGrid
- [ ] T046 [US2] Update historical data persistence to include PR data

**Checkpoint**: User Stories 1 AND 2 both work independently

---

## Phase 5: User Story 3 - Track Code Contribution Activity (Priority: P2)

**Goal**: Display commit activity with daily/weekly/monthly aggregation and repository comparison

**Independent Test**: User can view commit statistics over different time periods and identify most active repositories

### Implementation for User Story 3

- [ ] T047 [US3] Implement GET /api/github/commits route in src/app/api/github/commits/route.ts with aggregation
- [ ] T048 [P] [US3] Create CommitTile component in src/app/components/tiles/CommitTile.tsx
- [ ] T049 [P] [US3] Add Recharts line chart to CommitTile for trend visualization
- [ ] T050 [P] [US3] Add time range selector (daily/weekly/monthly) to CommitTile
- [ ] T051 [P] [US3] Add modal drill-down to CommitTile showing commit details and repository breakdown
- [ ] T052 [P] [US3] Add loading states (Skeleton) to CommitTile
- [ ] T053 [P] [US3] Add error states (Alert) to CommitTile
- [ ] T054 [US3] Integrate CommitTile into DashboardGrid
- [ ] T055 [US3] Update historical data persistence to include commit data

**Checkpoint**: User Stories 1, 2, AND 3 all work independently

---

## Phase 6: User Story 4 - Monitor Workflow Execution Status (Priority: P3)

**Goal**: Display GitHub Actions workflow run statistics with success/failure breakdown and trends

**Independent Test**: User can view workflow run statistics with success and failure rates over time

### Implementation for User Story 4

- [ ] T056 [US4] Implement GET /api/github/workflows route in src/app/api/github/workflows/route.ts with aggregation
- [ ] T057 [P] [US4] Create WorkflowTile component in src/app/components/tiles/WorkflowTile.tsx
- [ ] T058 [P] [US4] Add Recharts bar chart to WorkflowTile showing success/failure breakdown
- [ ] T059 [P] [US4] Add time range selector (daily/weekly/monthly) to WorkflowTile
- [ ] T060 [P] [US4] Add modal drill-down to WorkflowTile showing workflow run details
- [ ] T061 [P] [US4] Add loading states (Skeleton) to WorkflowTile
- [ ] T062 [P] [US4] Add error states (Alert) to WorkflowTile
- [ ] T063 [US4] Integrate WorkflowTile into DashboardGrid
- [ ] T064 [US4] Update historical data persistence to include workflow run data

**Checkpoint**: All data tiles (US1-4) are fully functional

---

## Phase 7: User Story 5 - Customize Dashboard Layout (Priority: P3)

**Goal**: Enable drag-and-drop tile reordering with layout persistence across sessions

**Independent Test**: User can drag and drop tiles, refresh the page, and see the custom layout preserved

### Implementation for User Story 5

- [ ] T065 [P] [US5] Implement GET /api/layout route in src/app/api/layout/route.ts for loading saved layout
- [ ] T066 [P] [US5] Implement POST /api/layout route in src/app/api/layout/route.ts for saving layout
- [ ] T067 [US5] Add @dnd-kit DndContext to DashboardGrid component with drag handlers
- [ ] T068 [US5] Wrap DashboardGrid tiles with SortableContext and useSortable hooks
- [ ] T069 [US5] Implement useLayout custom hook in src/hooks/useLayout.ts for layout persistence
- [ ] T070 [P] [US5] Add visual drag indicators (cursor, opacity, drop zones) to tiles
- [ ] T071 [P] [US5] Add ARIA labels for keyboard navigation during drag-and-drop
- [ ] T072 [US5] Persist layout to localStorage on drag end
- [ ] T073 [US5] Load saved layout from localStorage on dashboard mount
- [ ] T074 [US5] Add layout reset button to restore default tile order

**Checkpoint**: All user stories (US1-5) are complete and independently functional

---

## Phase 8: Testing (All User Stories)

**Purpose**: Comprehensive test coverage per Constitution requirements

### Unit Tests

- [ ] T075 [P] Write unit tests for cache.ts in tests/unit/lib/cache.test.ts (≥85% coverage)
- [ ] T076 [P] Write unit tests for github-client.ts in tests/unit/lib/github-client.test.ts (≥85% coverage)
- [ ] T077 [P] Write unit tests for historical-data.ts in tests/unit/lib/historical-data.test.ts (≥85% coverage)
- [ ] T078 [P] Write unit tests for useGitHubData hook in tests/unit/hooks/useGitHubData.test.ts

### Integration Tests (MSW)

- [ ] T079 [P] Write integration tests for /api/github/repositories in tests/integration/api/repositories.test.ts
- [ ] T080 [P] Write integration tests for /api/github/security in tests/integration/api/security.test.ts
- [ ] T081 [P] Write integration tests for /api/github/pull-requests in tests/integration/api/pull-requests.test.ts
- [ ] T082 [P] Write integration tests for /api/github/commits in tests/integration/api/commits.test.ts
- [ ] T083 [P] Write integration tests for /api/github/workflows in tests/integration/api/workflows.test.ts
- [ ] T084 [P] Write integration tests for /api/layout in tests/integration/api/layout.test.ts
- [ ] T085 Write integration tests for DashboardGrid drag-and-drop in tests/integration/components/DashboardGrid.test.tsx

### E2E Tests (Playwright)

- [ ] T086 Write E2E test for OAuth flow in tests/e2e/auth.spec.ts
- [ ] T087 Write E2E test for dashboard tile display in tests/e2e/dashboard.spec.ts
- [ ] T088 Write E2E test for drag-and-drop reordering in tests/e2e/drag-drop.spec.ts
- [ ] T089 Write E2E test for modal drill-down interactions in tests/e2e/modals.spec.ts

**Checkpoint**: Test coverage meets Constitution targets (≥80% UI components, ≥85% utilities, ≥90% critical paths)

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Final improvements and deployment preparation

- [ ] T090 [P] Add rate limit warning indicator when remaining requests < 100
- [ ] T091 [P] Add last updated timestamps to all tiles
- [ ] T092 [P] Implement empty state component when user has no repositories
- [ ] T093 [P] Add global refresh button to dashboard header
- [ ] T094 [P] Add repository filter dropdown (show all vs. specific repos)
- [ ] T095 [P] Optimize Next.js bundle with dynamic imports for tile components
- [ ] T096 Run bundle analysis (pnpm build --analyze) and verify <200KB main chunk
- [ ] T097 [P] Run accessibility audit with axe DevTools and fix violations
- [ ] T098 [P] Test dark mode theme on all components
- [ ] T099 [P] Test responsive layouts on mobile (320px), tablet (768px), desktop (1024px, 1440px)
- [ ] T100 [P] Add error tracking/logging service integration (optional)
- [ ] T101 Update README.md with setup instructions from quickstart.md
- [ ] T102 Run full test suite and verify all tests pass
- [ ] T103 Deploy to Vercel staging environment with production GitHub OAuth config
- [ ] T104 Test with real GitHub data in staging environment
- [ ] T105 Run Lighthouse audit and verify Core Web Vitals (LCP ≤2.5s, FID ≤100ms, CLS ≤0.1)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies - start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 completion - BLOCKS all user stories
- **Phase 3 (US1)**: Depends on Phase 2 completion - MVP foundation
- **Phase 4 (US2)**: Depends on Phase 2 completion - can start in parallel with US3 if resourced
- **Phase 5 (US3)**: Depends on Phase 2 completion - can start in parallel with US2 if resourced
- **Phase 6 (US4)**: Depends on Phase 2 completion - can start in parallel with US2/US3 if resourced
- **Phase 7 (US5)**: Depends on Phase 3-6 completion (needs tiles to exist for drag-and-drop)
- **Phase 8 (Testing)**: Can write tests alongside implementation (TDD) or after completion
- **Phase 9 (Polish)**: Depends on desired user stories being complete

### User Story Dependencies

- **US1 (Security Overview)**: No dependencies on other stories - can complete first for MVP
- **US2 (Pull Requests)**: Independent from US1, US3, US4 - can run in parallel
- **US3 (Commits)**: Independent from US1, US2, US4 - can run in parallel
- **US4 (Workflows)**: Independent from US1, US2, US3 - can run in parallel
- **US5 (Layout)**: Depends on at least US1 being complete (needs tiles to reorder)

### Within Each User Story

- API route implementation before tile component
- Base tile component before modal drill-down
- Data fetching before visualization (charts)
- Core functionality before loading/error states
- Component complete before integration into DashboardGrid

### Parallel Opportunities

**Phase 1 (Setup)**:
- T002 (shadcn), T003 (dev deps), T005 (gitignore), T006 (directories) can run in parallel

**Phase 2 (Foundational)**:
- T009, T010, T011, T012, T013, T016, T017, T019, T020 can all run in parallel

**Phase 3 (US1)**:
- T021 (repositories API) and T022 (security API) can run in parallel
- T024 (loading) and T025 (error) can run in parallel
- T027 (SecurityTile) and T028 (DependabotTile) can run in parallel
- T030 (Security modal) and T031 (Dependabot modal) can run in parallel
- T033 (Security loading) and T034 (Dependabot loading) can run in parallel
- T035 (Security error) and T036 (Dependabot error) can run in parallel

**Phase 4-6 (US2, US3, US4)**: Entire user stories can run in parallel with separate developers

**Phase 8 (Testing)**: Most tests within each category can run in parallel

**Phase 9 (Polish)**: T090, T091, T092, T093, T094, T095, T097, T098, T099, T100 can run in parallel

---

## Implementation Strategy

### MVP First (Recommended)

1. **Phase 1**: Setup (1-2 hours)
2. **Phase 2**: Foundational (4-6 hours) - CRITICAL
3. **Phase 3**: User Story 1 only (6-8 hours)
4. **Validate**: Test security dashboard independently
5. **Deploy MVP**: Ship US1 to production

**MVP Scope**: Just User Story 1 provides immediate value (security overview)

### Incremental Delivery

1. **Foundation**: Phase 1 + 2 (6-8 hours total)
2. **MVP (US1)**: Phase 3 (6-8 hours) → Deploy
3. **Add US2**: Phase 4 (4-6 hours) → Deploy
4. **Add US3**: Phase 5 (4-6 hours) → Deploy
5. **Add US4**: Phase 6 (4-6 hours) → Deploy
6. **Add US5**: Phase 7 (4-6 hours) → Deploy
7. **Testing**: Phase 8 (8-12 hours)
8. **Polish**: Phase 9 (4-6 hours) → Final deploy

**Total Estimate**: 40-60 hours for full feature

### Parallel Team Strategy

With 3 developers:

1. **Week 1**: All complete Phase 1 + 2 together (foundation)
2. **Week 2**:
   - Dev A: US1 (Security) → MVP
   - Dev B: US2 (PRs)
   - Dev C: US3 (Commits)
3. **Week 3**:
   - Dev A: US4 (Workflows)
   - Dev B: US5 (Layout)
   - Dev C: Testing (Phase 8)
4. **Week 4**: All work on Polish (Phase 9) together

---

## Task Count Summary

- **Total Tasks**: 105
- **Phase 1 (Setup)**: 7 tasks
- **Phase 2 (Foundational)**: 13 tasks (BLOCKING)
- **Phase 3 (US1)**: 17 tasks
- **Phase 4 (US2)**: 9 tasks
- **Phase 5 (US3)**: 9 tasks
- **Phase 6 (US4)**: 9 tasks
- **Phase 7 (US5)**: 10 tasks
- **Phase 8 (Testing)**: 15 tasks
- **Phase 9 (Polish)**: 16 tasks

**Parallelizable**: 45 tasks marked [P] (42% of total)

**MVP Scope** (US1 only): 37 tasks (Phase 1 + 2 + 3)

---

## Notes

- Each task includes exact file path for implementation
- [P] tasks can be executed in parallel (different files, no dependencies)
- [Story] labels map tasks to user stories for traceability
- Tests can be written alongside implementation (TDD) or after
- Constitution requires ≥80% UI coverage, ≥85% utility coverage
- Stop at any checkpoint to validate story independently
- Commit after each task or logical task group
- Each user story should be independently deployable as an increment
