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
import { GitCommit, RefreshCw, TrendingUp, Calendar } from "lucide-react";
import { formatLastUpdated } from "@/lib/format-time";

interface CommitData {
  sha: string;
  repositoryId: number;
  repositoryName: string;
  message: string;
  author: {
    name: string;
    email: string;
  };
  timestamp: string;
  url: string;
}

interface AggregatedData {
  period: string;
  repositoryId: number | null;
  count: number;
}

interface CommitResponse {
  data: CommitData[];
  aggregated: AggregatedData[];
  summary: {
    totalCommits: number;
    mostActiveRepo: string;
    avgCommitsPerDay: number;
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

export default function CommitTile() {
  const [data, setData] = useState<CommitResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [timeRange, setTimeRange] = useState<"day" | "week" | "month">("day");
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const fetchData = async (refresh = false) => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        groupBy: timeRange,
        ...(refresh && { refresh: "true" }),
      });

      const response = await fetch(`/api/github/commits?${params}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to fetch commit data");
      }

      const result = await response.json();
      setData(result);
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [timeRange]);

  const handleRefresh = () => {
    fetchData(true);
  };

  const handleRetry = () => {
    fetchData();
  };

  if (loading) {
    return (
      <Card className="p-6 border-purple-500/50">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <GitCommit className="w-5 h-5 text-purple-500" />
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
      <Card className="p-6 border-purple-500/50">
        <div className="flex items-center gap-2 mb-4">
          <GitCommit className="w-5 h-5 text-purple-500" />
          <h3 className="font-semibold">Commit Activity</h3>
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

  const chartData = data.aggregated.map((item) => ({
    name: formatPeriod(item.period, timeRange),
    commits: item.count,
  }));

  const ModalContent = () => (
    <>
      <div className="mb-4">
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div>
            <p className="text-sm text-muted-foreground">Total Commits</p>
            <p className="text-2xl font-bold">{data.summary.totalCommits}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Avg/Day</p>
            <p className="text-2xl font-bold">{data.summary.avgCommitsPerDay}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Most Active</p>
            <p className="text-sm font-medium truncate">{data.summary.mostActiveRepo}</p>
          </div>
        </div>
      </div>

      <div className="mb-4">
        <h4 className="font-semibold mb-2">Recent Commits</h4>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {data.data.slice(0, 50).map((commit) => (
            <div
              key={commit.sha}
              className="p-3 rounded-lg border bg-card hover:bg-accent transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0 overflow-hidden">
                  <p className="text-sm font-medium wrap-break-word">{commit.message}</p>
                  <p className="text-xs text-muted-foreground mt-1 wrap-break-word">
                    {commit.author.name} • {commit.repositoryName}
                  </p>
                  <p className="text-xs text-muted-foreground wrap-break-word">
                    {new Date(commit.timestamp).toLocaleString()}
                  </p>
                </div>
                <a
                  href={commit.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-purple-500 hover:underline whitespace-nowrap shrink-0"
                >
                  View
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <>
      <Card className="p-6 border-purple-500/50 cursor-pointer hover:border-purple-500 transition-colors" onClick={() => setShowModal(true)}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <GitCommit className="w-5 h-5 text-purple-500" />
            <h3 className="font-semibold">Commit Activity</h3>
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
            <LineChart data={chartData}>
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
                dataKey="commits"
                stroke="rgb(168, 85, 247)"
                strokeWidth={2}
                dot={{ fill: "rgb(168, 85, 247)", r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-2xl font-bold text-purple-500">{data.summary.totalCommits}</p>
            <p className="text-xs text-muted-foreground">Total</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{data.summary.avgCommitsPerDay}</p>
            <p className="text-xs text-muted-foreground">Avg/Day</p>
          </div>
          <div>
            <p className="text-sm font-medium truncate">{data.summary.mostActiveRepo}</p>
            <p className="text-xs text-muted-foreground">Most Active</p>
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
          <DialogContent className="max-w-3xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <GitCommit className="w-5 h-5 text-purple-500" />
                Commit Activity Details
              </DialogTitle>
            </DialogHeader>
            <ModalContent />
          </DialogContent>
        </Dialog>
      ) : (
        <Sheet open={showModal} onOpenChange={setShowModal}>
          <SheetContent side="bottom" className="h-[80vh]">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <GitCommit className="w-5 h-5 text-purple-500" />
                Commit Activity Details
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

function formatPeriod(period: string, groupBy: "day" | "week" | "month"): string {
  if (groupBy === "day") {
    const date = new Date(period);
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } else if (groupBy === "week") {
    return period.replace(/(\d{4})-W(\d+)/, "W$2");
  } else {
    const date = new Date(period + "-01");
    return date.toLocaleDateString(undefined, { month: "short", year: "numeric" });
  }
}
