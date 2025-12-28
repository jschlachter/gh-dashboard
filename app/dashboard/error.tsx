'use client';

import { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

/**
 * Dashboard Error Boundary
 * 
 * Catches and displays errors that occur in the dashboard.
 * Implements FR-015 (error handling) and Constitution UX principle.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to console for debugging
    console.error('Dashboard error:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription className="mt-2">
            {error.message || 'An unexpected error occurred while loading the dashboard.'}
          </AlertDescription>
        </Alert>

        <div className="mt-6 flex gap-3">
          <Button onClick={reset} className="flex-1">
            Try again
          </Button>
          <Button
            variant="outline"
            onClick={() => window.location.href = '/'}
            className="flex-1"
          >
            Go home
          </Button>
        </div>

        {error.digest && (
          <p className="text-xs text-muted-foreground mt-4 text-center">
            Error ID: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}
