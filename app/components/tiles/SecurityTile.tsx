'use client';

import { useState } from 'react';
import { Shield, RefreshCw, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useGitHubData } from '@/hooks/useGitHubData';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { formatLastUpdated } from '@/lib/format-time';
import type { SecurityAdvisory } from '@/types/github';

interface SecurityTileProps {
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

// Helper component for advisory list
function AdvisoryList({ advisories }: { advisories: SecurityAdvisory[] }) {
  return (
    <div className="space-y-3 max-h-96 overflow-y-auto">
      {advisories.length === 0 ? (
        <p className="text-muted-foreground text-sm text-center py-8">
          No security advisories found. Great job! 🎉
        </p>
      ) : (
        advisories.map((advisory) => (
          <div key={advisory.id} className="border rounded-lg p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-medium text-sm">{advisory.title}</h4>
              <span
                className={`px-2 py-1 rounded text-xs font-bold whitespace-nowrap ${
                  advisory.severity === 'critical'
                    ? 'bg-red-500 text-white'
                    : advisory.severity === 'high'
                    ? 'bg-orange-500 text-white'
                    : advisory.severity === 'medium'
                    ? 'bg-yellow-500 text-white'
                    : 'bg-blue-500 text-white'
                }`}
              >
                {advisory.severity.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{advisory.repositoryName}</p>
            <p className="text-sm">{advisory.description}</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2">
              <span>Package: {advisory.affectedPackage}</span>
              {advisory.patchedVersion && <span>Fix: {advisory.patchedVersion}</span>}
            </div>
            <a
              href={advisory.url}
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
 * SecurityTile Component
 * 
 * Displays security advisories grouped by severity.
 * Implements US1 (security overview) with drill-down modal, loading, error, and refresh.
 */
export default function SecurityTile({ className }: SecurityTileProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const isMobile = useIsMobile();

  const { data, isLoading, error, refetch, lastUpdated } = useGitHubData<{
    data: { advisories: SecurityAdvisory[] };
    summary: {
      advisories: {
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
            <Shield className="h-5 w-5 text-red-500" />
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
            <Shield className="h-5 w-5 text-red-500" />
            <CardTitle>Security Advisories</CardTitle>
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

  const summary = data?.summary.advisories || { critical: 0, high: 0, medium: 0, low: 0 };
  const advisories = data?.data.advisories || [];
  const totalCount = summary.critical + summary.high + summary.medium + summary.low;

  const ModalContent = (
    <>
      {isMobile ? (
        <SheetHeader>
          <SheetTitle>Security Advisories ({totalCount})</SheetTitle>
        </SheetHeader>
      ) : (
        <DialogHeader>
          <DialogTitle>Security Advisories ({totalCount})</DialogTitle>
        </DialogHeader>
      )}
      <div className="mt-4">
        <AdvisoryList advisories={advisories} />
      </div>
    </>
  );

  return (
    <>
      <Card
        className={`${className} cursor-pointer hover:border-red-500 transition-colors`}
        onClick={() => setIsModalOpen(true)}
      >
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-red-500" />
            <CardTitle>Security Advisories</CardTitle>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              handleRefresh();
            }}
            disabled={isLoading}
            aria-label="Refresh security advisories"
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
