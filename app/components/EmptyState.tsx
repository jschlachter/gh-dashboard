'use client';

import { Inbox, ExternalLink } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
}

/**
 * EmptyState Component
 * 
 * Displays a friendly message when the user has no repositories or data to display.
 * Implements T092 (empty state for users with no repositories).
 */
export default function EmptyState({
  title = "No Repositories Found",
  description = "It looks like you don't have any repositories yet. Create or fork a repository on GitHub to get started!",
  actionLabel = "Go to GitHub",
  actionHref = "https://github.com/new"
}: EmptyStateProps) {
  return (
    <Card className="col-span-full">
      <CardContent className="flex flex-col items-center justify-center py-16 px-4 text-center">
        <div className="rounded-full bg-muted p-6 mb-6">
          <Inbox className="h-12 w-12 text-muted-foreground" />
        </div>
        
        <h2 className="text-2xl font-semibold mb-2">{title}</h2>
        <p className="text-muted-foreground max-w-md mb-6">
          {description}
        </p>
        
        {actionHref && (
          <Button asChild>
            <a 
              href={actionHref} 
              target="_blank" 
              rel="noopener noreferrer"
              className="gap-2"
            >
              {actionLabel}
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
