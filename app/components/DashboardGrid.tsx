'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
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
import { useGitHubData } from '@/hooks/useGitHubData';
import SortableTile from '@/app/components/SortableTile';
import RateLimitWarning from '@/app/components/RateLimitWarning';
import EmptyState from '@/app/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { RotateCcw } from 'lucide-react';
import type { Repository, RateLimitInfo } from '@/types/github';

// Dynamic imports for tile components (T095 - Bundle optimization)
const RepositoriesTile = dynamic(() => import('./tiles/RepositoriesTile'), {
  loading: () => <TileSkeleton />,
  ssr: false,
});

const SecurityTile = dynamic(() => import('./tiles/SecurityTile'), {
  loading: () => <TileSkeleton />,
  ssr: false,
});

const DependabotTile = dynamic(() => import('./tiles/DependabotTile'), {
  loading: () => <TileSkeleton />,
  ssr: false,
});

const PullRequestTile = dynamic(() => import('./tiles/PullRequestTile'), {
  loading: () => <TileSkeleton />,
  ssr: false,
});

const CommitTile = dynamic(() => import('./tiles/CommitTile'), {
  loading: () => <TileSkeleton />,
  ssr: false,
});

const WorkflowTile = dynamic(() => import('./tiles/WorkflowTile'), {
  loading: () => <TileSkeleton />,
  ssr: false,
});

// Loading skeleton for tiles
function TileSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-8 w-8 rounded" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-8 w-1/2" />
      </CardContent>
    </Card>
  );
}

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
  
  // Fetch repositories to get rate limit info
  const { data: reposData } = useGitHubData<{
    data: Repository[];
    metadata: {
      totalCount: number;
      lastUpdated: string;
      rateLimit: RateLimitInfo;
    };
  }>({
    endpoint: '/api/github/repositories',
    refetchInterval: 5 * 60 * 1000, // 5 minutes
  });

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
  const tileComponents: Record<string, React.ReactNode> = useMemo(() => ({
    'repositories': <RepositoriesTile key='repositories' />,
    'security-advisories': <SecurityTile key='security-advisories' />,
    'dependabot-alerts': <DependabotTile key='dependabot-alerts' />,
    'pull-requests': <PullRequestTile key='pull-requests' />,
    'commits': <CommitTile key='commits'/>,
    'workflows': <WorkflowTile key='workflows' />,
  }), []);

  // Get ordered tiles based on layout
  const orderedTiles = useMemo(() => {
    if (!layout?.tileOrder) return Object.keys(tileComponents);
    return layout.tileOrder.filter((id) => id in tileComponents);
  }, [layout, tileComponents]);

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
  
  // Check if user has no repositories
  const hasNoRepositories = reposData?.data && reposData.data.length === 0;
  
  if (hasNoRepositories) {
    return (
      <div className="space-y-4">
        <RateLimitWarning rateLimit={reposData?.metadata.rateLimit} />
        <EmptyState />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Rate limit warning */}
      <RateLimitWarning rateLimit={reposData?.metadata.rateLimit} />
      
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
