# with-docker Constitution

## Core Principles

### I. Code Quality (NON-NEGOTIABLE)
All code commits MUST maintain or improve code quality standards. TypeScript strict mode required; no `any` types without documented justification. Linting via ESLint enforced pre-commit. Code reviews verify adherence to naming conventions (PascalCase for components, camelCase for utilities). Duplicated logic refactored into reusable utilities or hooks. Cyclomatic complexity targets: functions ≤5, components ≤3 sections.

### II. Testing Standards (MANDATORY)
Tests MUST be written before or alongside feature implementation (TDD preferred). Coverage targets: critical paths ≥90%, utilities ≥85%, UI components ≥80%. Integration tests required for: route handlers, cross-component communication, API interactions. Jest + React Testing Library for unit/component tests; Playwright for E2E. All test files co-located with implementation. Test names describe behavior, not mechanics. Red-Green-Refactor cycle enforced in PR reviews.

### III. User Experience Consistency
UI components sourced from a unified design system (shadcn/ui). Tailwind CSS for styling; no arbitrary inline styles. Dark mode support required for all pages. Semantic HTML enforced; ARIA labels mandatory for interactive elements. Responsive design targets: mobile-first, tested at 320px, 768px, 1024px, 1440px. Loading and error states must be designed before implementation. Accessibility audits (WCAG AA) required before release.

### IV. Performance Requirements
Core Web Vitals targets: LCP ≤2.5s, FID ≤100ms, CLS ≤0.1 (Next.js defaults). Image optimization mandatory: next/image for all images. Font optimization via next/font. Client bundle size budgets: main chunk ≤200KB, total ≤500KB. Server Components preferred; Client Components only for interactivity. Suspense + lazy loading for async data. Performance metrics tracked per release; regressions block merge.

### V. Architecture & Modularity
All features built as isolated, composable modules. Server Components by default; Client Components marked with `'use client'`. Route organization via App Router with feature-based grouping. Shared logic in `src/lib/` (utilities) and `src/hooks/` (custom hooks). Configuration centralized; environment variables in `.env.local` (never committed). Dependencies reviewed before adoption; outdated packages flagged in CI.

## Quality Gates & Review Process

Code reviews MUST verify:
- All principles above are met
- No console.errors or warnings in production builds
- No accessibility violations (axe DevTools)
- No performance regressions (Lighthouse ≥90)
- Test coverage maintained or improved
- Commit messages follow conventions (imperative, ≤72 chars, descriptive)

Breaking changes require MINOR version bump and migration guide. Bug fixes are PATCH; new features are MINOR; principle changes are MAJOR.

## Development Workflow

1. **Branch**: Feature branches from `main`, naming: `feature/desc` or `fix/desc`
2. **Develop**: Follow principles above; use `pnpm dev` for hot reload
3. **Test**: Write tests before or alongside; run `pnpm test` (when configured)
4. **Lint**: `pnpm lint` must pass; fix violations automatically if possible
5. **Build**: `pnpm build` must succeed with no errors or warnings
6. **Review**: Code review verifies all quality gates; at least one approval required
7. **Merge**: Squash + merge preferred to keep history clean

## Governance

This Constitution supersedes all other coding practices and guidelines. Amendments require:
1. Documented rationale explaining business/technical justification
2. Impact assessment on existing code and workflows
3. Migration plan if changes break existing work
4. Approval via code review with explicit consent

Version bumps follow semantic versioning: MAJOR.MINOR.PATCH. Compliance is verified by automated linting + CI checks and manual review. Violations must be resolved before merge; exceptions logged with justification in PR comments.

Runtime guidance lives in `.github/copilot-instructions.md`; this Constitution defines the *why*, not the *how*.

**Version**: 1.0.0 | **Ratified**: 2025-12-27 | **Last Amended**: 2025-12-27
