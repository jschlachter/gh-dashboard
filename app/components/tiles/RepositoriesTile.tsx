'use client';

import { useState, useMemo } from 'react';
import { FolderGit2, RefreshCw, AlertTriangle, Search, Lock, Globe } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useGitHubData } from '@/hooks/useGitHubData';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { formatLastUpdated } from '@/lib/format-time';
import { formatDistanceToNow } from 'date-fns';
import type { Repository } from '@/types/github';

interface RepositoriesTileProps {
  className?: string;
}

/**
 * Helper component for repository list item
 */
function RepositoryItem({ repo }: { repo: Repository }) {
  const lastUpdated = formatDistanceToNow(new Date(repo.pushedAt), { addSuffix: true });
  
  // Check if repository was updated in the last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const isRecentlyUpdated = new Date(repo.pushedAt) > sevenDaysAgo;
  
  return (
    <Card className="p-4 hover:border-primary/50 transition-colors">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <a
              href={repo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sm hover:underline break-all"
            >
              {repo.fullName}
            </a>
            {repo.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                {repo.description}
              </p>
            )}
          </div>
          <a
            href={repo.url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0"
          >
            <Button size="sm" variant="ghost" className="h-8 px-2">
              <span className="text-xs">View</span>
            </Button>
          </a>
        </div>
        
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={repo.isPrivate ? 'secondary' : 'outline'} className="text-xs">
            {repo.isPrivate ? (
              <>
                <Lock className="h-3 w-3 mr-1" />
                Private
              </>
            ) : (
              <>
                <Globe className="h-3 w-3 mr-1" />
                Public
              </>
            )}
          </Badge>
          {isRecentlyUpdated && (
            <Badge variant="default" className="text-xs bg-green-500 hover:bg-green-600">
              Recently Updated
            </Badge>
          )}
          <span className="text-xs text-muted-foreground">
            Updated {lastUpdated}
          </span>
        </div>
      </div>
    </Card>
  );
}

/**
 * Helper component for repository list with search
 */
function RepositoryList({ repositories }: { repositories: Repository[] }) {
  const [searchQuery, setSearchQuery] = useState('');
  
  // Filter repositories based on search query
  const filteredRepos = useMemo(() => {
    if (!searchQuery.trim()) return repositories;
    
    const query = searchQuery.toLowerCase();
    return repositories.filter((repo) =>
      repo.name.toLowerCase().includes(query) ||
      repo.fullName.toLowerCase().includes(query) ||
      repo.owner.login.toLowerCase().includes(query) ||
      (repo.description && repo.description.toLowerCase().includes(query))
    );
  }, [repositories, searchQuery]);
  
  return (
    <div className="space-y-4">
      {/* Search input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search repositories..."
          value={searchQuery}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
          className="pl-9"
          aria-label="Search repositories by name, owner, or description"
        />
      </div>
      
      {/* Repository list */}
      <div className="space-y-3 max-h-[60vh] overflow-y-auto">
        {filteredRepos.length === 0 ? (
          <p className="text-muted-foreground text-sm text-center py-8">
            {searchQuery ? 'No repositories match your search.' : 'No repositories found.'}
          </p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              Showing {filteredRepos.length} of {repositories.length} repositories
            </p>
            {filteredRepos.map((repo) => (
              <RepositoryItem key={repo.id} repo={repo} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * RepositoriesTile Component
 * 
 * Displays a summary of all authorized repositories with counts for total, private, and public repos.
 * Implements US6 (repository list view) with drill-down modal, search/filter, loading, error, and refresh.
 * 
 * Features:
 * - Summary view with total, private, public counts
 * - Modal with searchable/filterable repository list
 * - Visual badges for public/private status
 * - Last updated timestamps
 * - GitHub navigation links
 * - Responsive modal (Dialog for desktop, Sheet for mobile)
 */
export default function RepositoriesTile({ className }: RepositoriesTileProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const isMobile = useIsMobile();

  const { data, isLoading, error, refetch, lastUpdated } = useGitHubData<{
    data: Repository[];
    metadata: {
      totalCount: number;
      lastUpdated: string;
    };
  }>({
    endpoint: '/api/github/repositories',
    refetchInterval: 5 * 60 * 1000, // 5 minutes
  });

  const handleRefresh = async () => {
    await refetch();
  };

  // Calculate summary stats (memoize to prevent dependency changes)
  const repositories = useMemo(() => data?.data || [], [data?.data]);
  const summary = useMemo(() => {
    const privateCount = repositories.filter((r) => r.isPrivate).length;
    const publicCount = repositories.filter((r) => !r.isPrivate).length;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentlyUpdated = repositories.filter((r) => new Date(r.pushedAt) > sevenDaysAgo).length;
    
    return {
      total: repositories.length,
      private: privateCount,
      public: publicCount,
      recentlyUpdated,
    };
  }, [repositories]);

  // Loading State
  if (isLoading && !data) {
    return (
      <Card className={className}>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <FolderGit2 className="h-5 w-5 text-primary" />
            <Skeleton className="h-6 w-32" />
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
            <FolderGit2 className="h-5 w-5 text-primary" />
            <CardTitle>Repositories</CardTitle>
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

  const ModalContent = (
    <>
      {isMobile ? (
        <SheetHeader>
          <SheetTitle>All Repositories ({summary.total})</SheetTitle>
        </SheetHeader>
      ) : (
        <DialogHeader>
          <DialogTitle>All Repositories ({summary.total})</DialogTitle>
        </DialogHeader>
      )}
      <div className="mt-4">
        <RepositoryList repositories={repositories} />
      </div>
    </>
  );

  return (
    <>
      <Card
        className={`${className} cursor-pointer hover:border-primary transition-colors`}
        onClick={() => setIsModalOpen(true)}
      >
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <FolderGit2 className="h-5 w-5 text-primary" />
            <CardTitle>Repositories</CardTitle>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              handleRefresh();
            }}
            disabled={isLoading}
            aria-label="Refresh repositories"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <span className="text-sm font-medium">Total</span>
              <span className="px-3 py-1 rounded-full text-sm font-bold bg-primary text-primary-foreground">
                {summary.total}
              </span>
            </div>
            
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Private</span>
              </div>
              <span className="px-3 py-1 rounded-full text-sm font-bold bg-secondary text-secondary-foreground">
                {summary.private}
              </span>
            </div>
            
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Public</span>
              </div>
              <span className="px-3 py-1 rounded-full text-sm font-bold bg-blue-500 text-white">
                {summary.public}
              </span>
            </div>
            
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <span className="text-sm font-medium">Recently Updated</span>
              <span className="px-3 py-1 rounded-full text-sm font-bold bg-green-500 text-white">
                {summary.recentlyUpdated}
              </span>
            </div>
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
          <DialogContent className="max-w-3xl">
            {ModalContent}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
