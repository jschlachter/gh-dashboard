"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { GitPullRequest, RefreshCw, Calendar, Clock, CheckCircle2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { formatLastUpdated } from "@/lib/format-time";

interface PullRequestData {
  id: number;
  number: number;
  repositoryId: number;
  repositoryName: string;
  title: string;
  author: {
    login: string;
    avatarUrl: string;
  };
  state: "open" | "closed";
  merged: boolean;
  draft: boolean;
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  reviewDecision: "approved" | "changes_requested" | "review_required" | null;
  commentsCount: number;
  url: string;
}

interface PRResponse {
  data: PullRequestData[];
  summary: {
    openCount: number;
    mergedCount: number;
    closedCount: number;
    avgTimeToMerge: number; // Seconds
    mergeRate: number; // Percentage (0-100)
  };
  metadata: {
    lastUpdated: string;
    rateLimit: {
      limit: number;
      remaining: number;
      reset: string;
      used: number;
    };
  };
}

export default function PullRequestTile() {
  const [data, setData] = useState<PRResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [timeRange, setTimeRange] = useState<"day" | "week" | "month">("week");
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const fetchData = async (refresh = false) => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        state: "all",
        ...(refresh && { refresh: "true" }),
      });

      const response = await fetch(`/api/github/pull-requests?${params}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to fetch pull request data");
      }

      const result = await response.json();
      setData(result);
    } catch (err: unknown) {
      const error = err as Error;
      setError(error.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRefresh = () => {
    fetchData(true);
  };

  const handleRetry = () => {
    fetchData();
  };

  if (loading) {
    return (
      <Card className="p-6 border-blue-500/50">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <GitPullRequest className="w-5 h-5 text-blue-500" />
            <Skeleton className="h-6 w-32" />
          </div>
          <Skeleton className="h-8 w-8 rounded" />
        </div>
        <Skeleton className="h-24 w-full mb-4" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6 border-blue-500/50">
        <div className="flex items-center gap-2 mb-4">
          <GitPullRequest className="w-5 h-5 text-blue-500" />
          <h3 className="font-semibold">Pull Requests</h3>
        </div>
        <Alert variant="destructive" className="mb-4">
          <p className="text-sm">{error}</p>
        </Alert>
        <Button onClick={handleRetry} variant="outline" size="sm">
          <RefreshCw className="w-4 h-4 mr-2" />
          Retry
        </Button>
      </Card>
    );
  }

  if (!data) {
    return null;
  }

  // Calculate trend data for chart
  const trendData = calculateTrends(data.data, timeRange);

  const ModalContent = () => {
    const openPRs = data.data.filter(pr => pr.state === "open");
    const closedPRs = data.data.filter(pr => pr.state === "closed");

    return (
      <>
        <div className="mb-4">
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <p className="text-sm text-muted-foreground">Open PRs</p>
              <p className="text-2xl font-bold text-blue-500">{data.summary.openCount}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Merge Rate</p>
              <p className="text-2xl font-bold">{data.summary.mergeRate}%</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Avg Time to Merge</p>
              <p className="text-lg font-bold">
                {formatDuration(data.summary.avgTimeToMerge)}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <h4 className="font-semibold mb-2 flex items-center gap-2">
            <GitPullRequest className="w-4 h-4 text-blue-500" />
            Open Pull Requests ({openPRs.length})
          </h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {openPRs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No open pull requests
              </p>
            ) : (
              openPRs.map((pr) => (
                <PRCard key={pr.id} pr={pr} />
              ))
            )}
          </div>
        </div>

        <div>
          <h4 className="font-semibold mb-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            Recently Closed ({closedPRs.slice(0, 10).length})
          </h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {closedPRs.slice(0, 10).map((pr) => (
              <PRCard key={pr.id} pr={pr} />
            ))}
          </div>
        </div>
      </>
    );
  };

  return (
    <>
      <Card className="p-6 border-blue-500/50 cursor-pointer hover:border-blue-500 transition-colors" onClick={() => setShowModal(true)}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <GitPullRequest className="w-5 h-5 text-blue-500" />
            <h3 className="font-semibold">Pull Requests</h3>
          </div>
          <div className="flex items-center gap-2">
            <Select value={timeRange} onValueChange={(value: "day" | "week" | "month") => setTimeRange(value)}>
              <SelectTrigger className="w-24 h-8" onClick={(e) => e.stopPropagation()}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">Daily</SelectItem>
                <SelectItem value="week">Weekly</SelectItem>
                <SelectItem value="month">Monthly</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                handleRefresh();
              }}
              className="h-8 w-8"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="h-32 mb-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11 }}
                className="text-muted-foreground"
              />
              <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "6px",
                }}
              />
              <Line
                type="monotone"
                dataKey="opened"
                stroke="rgb(59, 130, 246)"
                strokeWidth={2}
                name="Opened"
                dot={{ fill: "rgb(59, 130, 246)", r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="merged"
                stroke="rgb(34, 197, 94)"
                strokeWidth={2}
                name="Merged"
                dot={{ fill: "rgb(34, 197, 94)", r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-2xl font-bold text-blue-500">{data.summary.openCount}</p>
            <p className="text-xs text-muted-foreground">Open</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-green-500">{data.summary.mergeRate}%</p>
            <p className="text-xs text-muted-foreground">Merge Rate</p>
          </div>
          <div>
            <p className="text-sm font-medium">{formatDuration(data.summary.avgTimeToMerge)}</p>
            <p className="text-xs text-muted-foreground">Avg Merge Time</p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t">
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {formatLastUpdated(data.metadata.lastUpdated)}
          </p>
        </div>
      </Card>

      {isDesktop ? (
        <Dialog open={showModal} onOpenChange={setShowModal}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <GitPullRequest className="w-5 h-5 text-blue-500" />
                Pull Request Details
              </DialogTitle>
            </DialogHeader>
            <ModalContent />
          </DialogContent>
        </Dialog>
      ) : (
        <Sheet open={showModal} onOpenChange={setShowModal}>
          <SheetContent side="bottom" className="h-[80vh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <GitPullRequest className="w-5 h-5 text-blue-500" />
                Pull Request Details
              </SheetTitle>
            </SheetHeader>
            <div className="mt-4">
              <ModalContent />
            </div>
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}

function PRCard({ pr }: { pr: PullRequestData }) {
  const age = formatDistanceToNow(new Date(pr.createdAt), { addSuffix: true });
  
  return (
    <div className="p-3 rounded-lg border bg-card hover:bg-accent transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium">#{pr.number}</span>
            {pr.merged && (
              <span className="text-xs px-2 py-0.5 bg-purple-500/10 text-purple-500 rounded-full">
                Merged
              </span>
            )}
            {pr.state === "open" && (
              <span className="text-xs px-2 py-0.5 bg-green-500/10 text-green-500 rounded-full">
                Open
              </span>
            )}
            {pr.draft && (
              <span className="text-xs px-2 py-0.5 bg-gray-500/10 text-gray-500 rounded-full">
                Draft
              </span>
            )}
          </div>
          <p className="text-sm font-medium truncate">{pr.title}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {pr.author.login} • {pr.repositoryName}
          </p>
          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
            <Clock className="w-3 h-3" />
            {age}
          </p>
        </div>
        <a
          href={pr.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-500 hover:underline whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          View
        </a>
      </div>
    </div>
  );
}

function calculateTrends(prs: PullRequestData[], timeRange: "day" | "week" | "month") {
  const now = new Date();
  const periods: Record<string, { opened: number; merged: number }> = {};
  
  // Generate period keys based on time range
  const periodCount = timeRange === "day" ? 7 : timeRange === "week" ? 4 : 3;
  
  for (let i = periodCount - 1; i >= 0; i--) {
    const date = new Date(now);
    
    if (timeRange === "day") {
      date.setDate(date.getDate() - i);
      const key = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      periods[key] = { opened: 0, merged: 0 };
    } else if (timeRange === "week") {
      date.setDate(date.getDate() - i * 7);
      const key = `W${Math.ceil(date.getDate() / 7)}`;
      periods[key] = { opened: 0, merged: 0 };
    } else {
      date.setMonth(date.getMonth() - i);
      const key = date.toLocaleDateString(undefined, { month: "short" });
      periods[key] = { opened: 0, merged: 0 };
    }
  }

  // Count PRs by period
  prs.forEach(pr => {
    const createdDate = new Date(pr.createdAt);
    let periodKey = "";
    
    if (timeRange === "day") {
      periodKey = createdDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } else if (timeRange === "week") {
      periodKey = `W${Math.ceil(createdDate.getDate() / 7)}`;
    } else {
      periodKey = createdDate.toLocaleDateString(undefined, { month: "short" });
    }
    
    if (periods[periodKey]) {
      periods[periodKey].opened++;
      
      if (pr.merged && pr.mergedAt) {
        const mergedDate = new Date(pr.mergedAt);
        let mergePeriodKey = "";
        
        if (timeRange === "day") {
          mergePeriodKey = mergedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
        } else if (timeRange === "week") {
          mergePeriodKey = `W${Math.ceil(mergedDate.getDate() / 7)}`;
        } else {
          mergePeriodKey = mergedDate.toLocaleDateString(undefined, { month: "short" });
        }
        
        if (periods[mergePeriodKey]) {
          periods[mergePeriodKey].merged++;
        }
      }
    }
  });

  return Object.entries(periods).map(([name, data]) => ({
    name,
    ...data,
  }));
}

function formatDuration(seconds: number): string {
  if (seconds === 0) return "N/A";
  
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  
  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  return `${hours}h`;
}
