'use client';

import { useState } from 'react';
import { ShieldAlert, RefreshCw, AlertTriangle } from 'lucide-react';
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
import type { DependabotAlert } from '@/types/github';

interface DependabotTileProps {
  className?: string;
}

// Helper component for severity badges
function SeverityBadge({ severity, count }: { severity: string; count: number }) {
  const colors = {
    critical: 'bg-red-500 text-white',
    high: 'bg-orange-500 text-white',
    medium: 'bg-yellow-500 text-white',
    low: 'bg-blue-500 text-white',
  };

  return (
    <div className="flex items-center justify-between p-3 rounded-lg border">
      <span className="text-sm font-medium capitalize">{severity}</span>
      <span className={`px-3 py-1 rounded-full text-sm font-bold ${colors[severity as keyof typeof colors]}`}>
        {count}
      </span>
    </div>
  );
}

// Helper component for alert list
function AlertList({ alerts }: { alerts: DependabotAlert[] }) {
  return (
    <div className="space-y-3 max-h-96 overflow-y-auto">
      {alerts.length === 0 ? (
        <p className="text-muted-foreground text-sm text-center py-8">
          No Dependabot alerts found. All dependencies are up to date! 🎉
        </p>
      ) : (
        alerts.map((alert) => (
          <div key={`${alert.repositoryId}-${alert.id}`} className="border rounded-lg p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-medium text-sm">{alert.package}</h4>
              <span
                className={`px-2 py-1 rounded text-xs font-bold whitespace-nowrap ${
                  alert.severity === 'critical'
                    ? 'bg-red-500 text-white'
                    : alert.severity === 'high'
                    ? 'bg-orange-500 text-white'
                    : alert.severity === 'medium'
                    ? 'bg-yellow-500 text-white'
                    : 'bg-blue-500 text-white'
                }`}
              >
                {alert.severity.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{alert.repositoryName}</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span>Manifest: {alert.manifestPath}</span>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="text-red-600">Vulnerable: {alert.vulnerableVersionRange}</span>
              {alert.fixedVersion && (
                <span className="text-green-600">Fix: {alert.fixedVersion}</span>
              )}
            </div>
            {alert.dismissedAt && (
              <p className="text-xs text-muted-foreground">
                Dismissed: {new Date(alert.dismissedAt).toLocaleDateString()}
                {alert.dismissReason && ` (${alert.dismissReason})`}
              </p>
            )}
            <a
              href={alert.url}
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
 * DependabotTile Component
 * 
 * Displays Dependabot alerts grouped by severity.
 * Implements US1 (security overview) with drill-down modal, loading, error, and refresh.
 */
export default function DependabotTile({ className }: DependabotTileProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const isMobile = useIsMobile();

  const { data, isLoading, error, refetch, lastUpdated } = useGitHubData<{
    data: { dependabotAlerts: DependabotAlert[] };
    summary: {
      dependabot: {
        critical: number;
        high: number;
        medium: number;
        low: number;
      };
    };
    metadata: { lastUpdated: string };
  }>({
    endpoint: '/api/github/security',
    refetchInterval: 5 * 60 * 1000, // 5 minutes
  });

  const handleRefresh = async () => {
    await refetch();
  };

  // Loading State
  if (isLoading && !data) {
    return (
      <Card className={className}>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-orange-500" />
            <Skeleton className="h-6 w-40" />
          </div>
          <Skeleton className="h-8 w-8 rounded" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-1/2" />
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
            <ShieldAlert className="h-5 w-5 text-orange-500" />
            <CardTitle>Dependabot Alerts</CardTitle>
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

  const summary = data?.summary.dependabot || { critical: 0, high: 0, medium: 0, low: 0 };
  
  // Sort alerts by severity: critical > high > medium > low
  const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  const sortedAlerts = (data?.data.dependabotAlerts || []).sort((a, b) => {
    const severityA = severityOrder[a.severity as keyof typeof severityOrder] ?? 999;
    const severityB = severityOrder[b.severity as keyof typeof severityOrder] ?? 999;
    return severityA - severityB;
  });
  
  // Filter alerts by selected severity
  const alerts = severityFilter === 'all'
    ? sortedAlerts
    : sortedAlerts.filter(alert => alert.severity === severityFilter);
  
  const totalCount = summary.critical + summary.high + summary.medium + summary.low;

  const ModalContent = (
    <>
      {isMobile ? (
        <SheetHeader>
          <SheetTitle>Dependabot Alerts ({totalCount})</SheetTitle>
        </SheetHeader>
      ) : (
        <DialogHeader>
          <DialogTitle>Dependabot Alerts ({totalCount})</DialogTitle>
        </DialogHeader>
      )}
      <div className="mt-4 space-y-4">
        <div className="flex items-center gap-2">
          <label htmlFor="severity-filter" className="text-sm font-medium whitespace-nowrap">
            Filter by severity:
          </label>
          <Select value={severityFilter} onValueChange={setSeverityFilter}>
            <SelectTrigger id="severity-filter" className="w-full">
              <SelectValue placeholder="All severities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All ({totalCount})</SelectItem>
              <SelectItem value="critical">Critical ({summary.critical})</SelectItem>
              <SelectItem value="high">High ({summary.high})</SelectItem>
              <SelectItem value="medium">Medium ({summary.medium})</SelectItem>
              <SelectItem value="low">Low ({summary.low})</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <AlertList alerts={alerts} />
      </div>
    </>
  );

  return (
    <>
      <Card
        className={`${className} cursor-pointer hover:border-orange-500 transition-colors`}
        onClick={() => setIsModalOpen(true)}
      >
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-orange-500" />
            <CardTitle>Dependabot Alerts</CardTitle>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              handleRefresh();
            }}
            disabled={isLoading}
            aria-label="Refresh Dependabot alerts"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <SeverityBadge severity="critical" count={summary.critical} />
            <SeverityBadge severity="high" count={summary.high} />
            <SeverityBadge severity="medium" count={summary.medium} />
            <SeverityBadge severity="low" count={summary.low} />
          </div>

          <div className="pt-4 border-t text-xs text-muted-foreground">
            {formatLastUpdated(lastUpdated)}
          </div>
        </CardContent>
      </Card>

      {/* Modal - Dialog for desktop, Sheet for mobile */}
      {isMobile ? (
        <Sheet open={isModalOpen} onOpenChange={setIsModalOpen}>
          <SheetContent side="bottom" className="h-[80vh]">
            {ModalContent}
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="max-w-2xl">
            {ModalContent}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
