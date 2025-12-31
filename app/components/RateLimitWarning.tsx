'use client';

import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { RateLimitInfo } from '@/types/github';

interface RateLimitWarningProps {
  rateLimit?: RateLimitInfo | null;
}

/**
 * RateLimitWarning Component
 * 
 * Displays a warning banner when GitHub API rate limit is running low (< 100 requests remaining).
 * Implements T090 (Polish & Cross-Cutting Concerns).
 */
export default function RateLimitWarning({ rateLimit }: RateLimitWarningProps) {
  if (!rateLimit || rateLimit.remaining >= 100) {
    return null;
  }

  const resetTime = new Date(rateLimit.reset);
  const now = new Date();
  const minutesUntilReset = Math.ceil((resetTime.getTime() - now.getTime()) / (1000 * 60));

  return (
    <Alert variant="destructive" className="mb-6">
      <AlertTriangle className="h-4 w-4" />
      <AlertDescription className="ml-2">
        <strong>Rate Limit Warning:</strong> Only {rateLimit.remaining} of {rateLimit.limit} GitHub API requests remaining.
        Resets in {minutesUntilReset} minute{minutesUntilReset !== 1 ? 's' : ''}.
      </AlertDescription>
    </Alert>
  );
}
