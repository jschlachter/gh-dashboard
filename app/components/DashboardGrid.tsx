'use client';

import SecurityTile from './tiles/SecurityTile';
import DependabotTile from './tiles/DependabotTile';

/**
 * DashboardGrid Component
 * 
 * Renders the dashboard grid with tiles. Currently displays security tiles for US1.
 * Future phases will add drag-and-drop functionality (US5) and additional tiles (US2-US4).
 * 
 * Implements FR-008 (responsive grid: 1 column mobile, 2-3 columns desktop)
 */
export default function DashboardGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {/* User Story 1: Security Overview Tiles */}
      <SecurityTile />
      <DependabotTile />

      {/* Future tiles will be added here in Phase 4-6:
       * - PullRequestTile (US2)
       * - CommitTile (US3)
       * - WorkflowTile (US4)
       */}
    </div>
  );
}
