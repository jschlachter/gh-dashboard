'use client';

import { useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { useLayout } from '@/hooks/useLayout';
import SortableTile from '@/app/components/SortableTile';
import SecurityTile from './tiles/SecurityTile';
import DependabotTile from './tiles/DependabotTile';
import PullRequestTile from './tiles/PullRequestTile';
import WorkflowTile from './tiles/WorkflowTile';
import CommitTile from './tiles/CommitTile';
import { Button } from '@/components/ui/button';
import { RotateCcw } from 'lucide-react';

/**
 * DashboardGrid Component
 * 
 * Renders the dashboard grid with tiles including security tiles (US1), pull request activity (US2),
 * commit activity (US3), and workflow tile (US4).
 * Now includes drag-and-drop functionality (US5).
 * 
 * Implements FR-008 (responsive grid: 1 column mobile, 2-3 columns desktop)
 */
export default function DashboardGrid() {
  const { layout, isLoading, saveLayout, resetLayout } = useLayout();
  const [activeId, setActiveId] = useState<string | null>(null);

  // Configure sensors for drag detection
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Drag must move 8px before activating
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Tile components map
  const tileComponents: Record<string, React.ReactNode> = {
    'security-advisories': <SecurityTile key='security-advisories' />,
    'dependabot-alerts': <DependabotTile key='dependabot-alerts' />,
    'pull-requests': <PullRequestTile key='pull-requests' />,
    'commits': <CommitTile key='commits'/>,
    'workflows': <WorkflowTile key='workflows' />,
  };

  // Get ordered tiles based on layout
  const orderedTiles = useMemo(() => {
    if (!layout?.tileOrder) return Object.keys(tileComponents);
    return layout.tileOrder.filter((id) => id in tileComponents);
  }, [layout?.tileOrder]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (over && active.id !== over.id) {
      const oldIndex = orderedTiles.indexOf(active.id as string);
      const newIndex = orderedTiles.indexOf(over.id as string);

      const newOrder = arrayMove(orderedTiles, oldIndex, newIndex);
      saveLayout(newOrder);
    }
  };

  const handleDragCancel = () => {
    setActiveId(null);
  };

  const handleReset = async () => {
    await resetLayout();
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Object.values(tileComponents)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Layout controls */}
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={handleReset}
          className="gap-2"
          aria-label="Reset dashboard layout to default order"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Layout
        </Button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <SortableContext items={orderedTiles} strategy={rectSortingStrategy}>
          <div 
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            role="region"
            aria-label="Dashboard tiles - use arrow keys to navigate and space to pick up/drop tiles for reordering"
          >
            {orderedTiles.map((tileId) => (
              <SortableTile key={tileId} id={tileId}>
                {tileComponents[tileId]}
              </SortableTile>
            ))}
          </div>
        </SortableContext>

        <DragOverlay>
          {activeId ? (
            <div className="opacity-50">
              {tileComponents[activeId]}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
