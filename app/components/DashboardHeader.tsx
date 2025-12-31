'use client';

import { useState, useCallback } from 'react';
import { RefreshCw, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ThemeToggle } from '@/app/components/ThemeToggle';
import { useGitHubData } from '@/hooks/useGitHubData';
import type { Repository } from '@/types/github';

interface DashboardHeaderProps {
  onRefresh?: () => void;
  selectedRepo?: string | null;
  onRepoChange?: (repoId: string | null) => void;
}

/**
 * DashboardHeader Component
 * 
 * Dashboard header with title, global refresh button (T093), and repository filter (T094).
 */
export default function DashboardHeader({
  onRefresh,
  selectedRepo,
  onRepoChange,
}: DashboardHeaderProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data: reposData } = useGitHubData<{
    data: Repository[];
  }>({
    endpoint: '/api/github/repositories',
    refetchInterval: 5 * 60 * 1000,
  });

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (onRefresh) {
        await onRefresh();
      }
      // Force reload all data
      window.location.reload();
    } finally {
      setTimeout(() => setIsRefreshing(false), 1000);
    }
  }, [onRefresh]);

  const repositories = reposData?.data || [];

  return (
    <div className="mb-8 flex items-start justify-between gap-4">
      <div className="flex-1">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-2">
          Monitor your GitHub repositories, security alerts, and activity
        </p>
      </div>

      <div className="flex items-center gap-2">
        {/* Repository Filter - T094 */}
        {repositories.length > 0 && (
          <Select
            value={selectedRepo || 'all'}
            onValueChange={(value) => onRepoChange?.(value === 'all' ? null : value)}
          >
            <SelectTrigger className="w-50" aria-label="Filter by repository">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="All repositories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All repositories</SelectItem>
              {repositories.map((repo) => (
                <SelectItem key={repo.id} value={repo.id.toString()}>
                  {repo.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Global Refresh Button - T093 */}
        <Button
          variant="outline"
          size="icon"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label="Refresh all dashboard data"
          title="Refresh all dashboard data"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </Button>

        <ThemeToggle />
      </div>
    </div>
  );
}
