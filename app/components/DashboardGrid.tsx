'use client';

import SecurityTile from './tiles/SecurityTile';
import DependabotTile from './tiles/DependabotTile';
import PullRequestTile from './tiles/PullRequestTile';
import WorkflowTile from './tiles/WorkflowTile';
import CommitTile from './tiles/CommitTile';

/**
 * DashboardGrid Component
 * 
 * Renders the dashboard grid with tiles including security tiles (US1), pull request activity (US2),
 * commit activity (US3), and workflow tile (US4).
 * Future phases will add drag-and-drop functionality (US5).
 * 
 * Implements FR-008 (responsive grid: 1 column mobile, 2-3 columns desktop)
 */
export default function DashboardGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {/* User Story 1: Security Overview Tiles */}
      <SecurityTile />
      <DependabotTile />

      {/* User Story 2: Pull Request Activity Tile */}
      <PullRequestTile />

      {/* User Story 3: Commit Activity Tile */}
      <CommitTile />

      {/* User Story 4: Workflow Monitoring Tile */}
      <WorkflowTile />
    </div>
  );
}
