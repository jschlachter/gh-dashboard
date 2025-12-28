'use client';

import SecurityTile from './tiles/SecurityTile';
import DependabotTile from './tiles/DependabotTile';
import WorkflowTile from './tiles/WorkflowTile';

/**
 * DashboardGrid Component
 * 
 * Renders the dashboard grid with tiles. Currently displays security tiles (US1) and workflow tile (US4).
 * Future phases will add drag-and-drop functionality (US5) and additional tiles (US2-US3).
 * 
 * Implements FR-008 (responsive grid: 1 column mobile, 2-3 columns desktop)
 */
export default function DashboardGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {/* User Story 1: Security Overview Tiles */}
      <SecurityTile />
      <DependabotTile />

      {/* User Story 4: Workflow Monitoring Tile */}
      <WorkflowTile />

      {/* Future tiles will be added here in Phase 4-5:
       * - PullRequestTile (US2)
       * - CommitTile (US3)
       */}
    </div>
  );
}
