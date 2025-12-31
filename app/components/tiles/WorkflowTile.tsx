'use client';

import { useState } from 'react';
import { PlayCircle, RefreshCw, AlertTriangle, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGitHubData } from '@/hooks/useGitHubData';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { formatLastUpdated } from '@/lib/format-time';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { WorkflowRun, AggregatedWorkflows, WorkflowSummary } from '@/types/github';

interface WorkflowTileProps {
  className?: string;
}

type TimeRange = 'day' | 'week' | 'month';

/**
 * Helper component for workflow stats
 */
function StatItem({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-lg border">
      <span className="text-sm font-medium">{label}</span>
      <span className={`text-lg font-bold ${color || ''}`}>
        {value}
      </span>
    </div>
  );
}

/**
 * Helper component for workflow run list
 */
function WorkflowRunList({ runs }: { runs: WorkflowRun[] }) {
  return (
    <div className="space-y-3">
      {runs.length === 0 ? (
        <p className="text-muted-foreground text-sm text-center py-8">
          No workflow runs found in the selected period.
        </p>
      ) : (
        runs.map((run) => (
          <div key={run.id} className="border rounded-lg p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-medium text-sm">{run.workflowName}</h4>
              <span
                className={`px-2 py-1 rounded text-xs font-bold whitespace-nowrap ${
                  run.conclusion === 'success'
                    ? 'bg-green-500 text-white'
                    : run.conclusion === 'failure'
                    ? 'bg-red-500 text-white'
                    : run.conclusion === 'cancelled'
                    ? 'bg-gray-500 text-white'
                    : run.status === 'in_progress'
                    ? 'bg-blue-500 text-white'
                    : 'bg-yellow-500 text-white'
                }`}
              >
                {run.conclusion?.toUpperCase() || run.status.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{run.repositoryName}</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2">
              <span>Event: {run.event}</span>
              {run.duration && <span>Duration: {formatDuration(run.duration)}</span>}
            </div>
            <div className="text-xs text-muted-foreground">
              Started: {new Date(run.startedAt).toLocaleString()}
            </div>
            <a
              href={run.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-primary hover:underline inline-block"
            >
              View on GitHub →
            </a>
          </div>
        ))
      )}
    </div>
  );
}

/**
 * Format duration in seconds to human-readable string
 */
function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

/**
 * WorkflowTile Component
 * 
 * Displays GitHub Actions workflow run statistics with success/failure breakdown.
 * Implements US4 (workflow monitoring) with drill-down modal, loading, error, and refresh.
 */
export default function WorkflowTile({ className }: WorkflowTileProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [timeRange, setTimeRange] = useState<TimeRange>('day');
  const isMobile = useIsMobile();

  const { data, isLoading, error, refetch, lastUpdated } = useGitHubData<{
    data: WorkflowRun[];
    aggregated: AggregatedWorkflows[];
    summary: WorkflowSummary;
    metadata: { lastUpdated: string };
  }>({
    endpoint: `/api/github/workflows?groupBy=${timeRange}`,
    refetchInterval: 5 * 60 * 1000, // 5 minutes
  });

  const handleRefresh = async () => {
    await refetch();
  };

  const handleTimeRangeChange = (value: string) => {
    setTimeRange(value as TimeRange);
  };

  // Loading State
  if (isLoading && !data) {
    return (
      <Card className={className}>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-purple-500" />
            <Skeleton className="h-6 w-40" />
          </div>
          <Skeleton className="h-8 w-8 rounded" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <div className="pt-4 border-t">
            <Skeleton className="h-4 w-40" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // Error State
  if (error) {
    return (
      <Card className={className}>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-purple-500" />
            <CardTitle>Workflow Runs</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="ml-2">
              {error.message}
            </AlertDescription>
          </Alert>
          <Button
            onClick={handleRefresh}
            variant="outline"
            className="w-full mt-4"
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const summary = data?.summary || {
    totalRuns: 0,
    successRate: 0,
    failureCount: 0,
    avgDuration: 0,
  };
  const workflowRuns = data?.data || [];
  const aggregatedData = data?.aggregated || [];

  // Prepare chart data
  const chartData = aggregatedData.map((item) => ({
    period: item.period,
    Success: item.success,
    Failure: item.failure,
    Cancelled: item.cancelled,
  }));

  const ModalContent = (
    <>
      {isMobile ? (
        <SheetHeader>
          <SheetTitle>Workflow Runs ({summary.totalRuns})</SheetTitle>
        </SheetHeader>
      ) : (
        <DialogHeader>
          <DialogTitle>Workflow Runs ({summary.totalRuns})</DialogTitle>
        </DialogHeader>
      )}
      <div className="mt-4 flex flex-col gap-4 h-full overflow-hidden">
        {/* Time Range Selector */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <Calendar className="h-4 w-4" />
          <Select value={timeRange} onValueChange={handleTimeRangeChange}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Daily</SelectItem>
              <SelectItem value="week">Weekly</SelectItem>
              <SelectItem value="month">Monthly</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Chart */}
        {chartData.length > 0 && (
          <div className="h-56 flex-shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="period" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="Success" fill="#22c55e" />
                <Bar dataKey="Failure" fill="#ef4444" />
                <Bar dataKey="Cancelled" fill="#6b7280" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Workflow Run List */}
        <div className="pt-4 border-t flex-1 min-h-0 flex flex-col overflow-hidden">
          <h3 className="font-semibold mb-3 flex-shrink-0">Recent Runs</h3>
          <div className="flex-1 min-h-0 overflow-y-auto">
            <WorkflowRunList runs={workflowRuns.slice(0, 50)} />
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <Card
        className={`${className} cursor-pointer hover:border-purple-500 transition-colors`}
        onClick={() => setIsModalOpen(true)}
      >
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-purple-500" />
            <CardTitle>Workflow Runs</CardTitle>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              handleRefresh();
            }}
            disabled={isLoading}
            aria-label="Refresh workflow runs"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <StatItem
              label="Total Runs"
              value={summary.totalRuns}
              color="text-purple-600"
            />
            <StatItem
              label="Success Rate"
              value={`${summary.successRate}%`}
              color={summary.successRate >= 80 ? 'text-green-600' : 'text-orange-600'}
            />
            <StatItem
              label="Failures"
              value={summary.failureCount}
              color={summary.failureCount > 0 ? 'text-red-600' : 'text-green-600'}
            />
            <StatItem
              label="Avg Duration"
              value={formatDuration(summary.avgDuration)}
            />
          </div>

          <div className="pt-4 border-t text-xs text-muted-foreground">
            {formatLastUpdated(lastUpdated)}
          </div>
        </CardContent>
      </Card>

      {/* Modal - Dialog for desktop, Sheet for mobile */}
      {isMobile ? (
        <Sheet open={isModalOpen} onOpenChange={setIsModalOpen}>
          <SheetContent side="bottom" className="h-[80vh] flex flex-col">
            {ModalContent}
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
            {ModalContent}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
