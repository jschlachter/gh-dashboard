import { auth } from "@/app/api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, GitPullRequest, GitCommit, Workflow, LayoutDashboard } from "lucide-react";

export default async function LandingPage() {
  const session = await auth();

  // Redirect to dashboard if already authenticated
  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <main className="w-full max-w-5xl space-y-12">
        {/* Hero Section */}
        <div className="space-y-6 text-center">
          <div className="flex items-center justify-center gap-2">
            <LayoutDashboard className="h-12 w-12 text-primary" />
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
              GitHub Dashboard
            </h1>
          </div>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground sm:text-xl">
            Monitor your repository security, track pull requests, view commit activity, and analyze workflow runs—all in one customizable dashboard.
          </p>
          <form action={async () => {
            "use server";
            const { signIn } = await import("@/app/api/auth/[...nextauth]/route");
            await signIn("github", { redirectTo: "/dashboard" });
          }}>
            <Button type="submit" size="lg" className="gap-2">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
              </svg>
              Sign in with GitHub
            </Button>
          </form>
        </div>

        {/* Features Grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader>
              <Shield className="h-8 w-8 text-red-500" />
              <CardTitle className="text-lg">Security Overview</CardTitle>
              <CardDescription>
                Track security advisories and Dependabot alerts with severity grouping
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <GitPullRequest className="h-8 w-8 text-blue-500" />
              <CardTitle className="text-lg">Pull Requests</CardTitle>
              <CardDescription>
                Monitor PR stats including open count, merge rate, and average time
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <GitCommit className="h-8 w-8 text-green-500" />
              <CardTitle className="text-lg">Commit Activity</CardTitle>
              <CardDescription>
                View commit trends with daily, weekly, and monthly aggregation
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Workflow className="h-8 w-8 text-purple-500" />
              <CardTitle className="text-lg">Workflow Runs</CardTitle>
              <CardDescription>
                Track GitHub Actions with success and failure breakdown
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* Additional Info */}
        <Card className="border-muted">
          <CardContent className="pt-6">
            <h2 className="mb-4 text-xl font-semibold">Key Features</h2>
            <ul className="space-y-2 text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 text-primary">•</span>
                <span>Customizable tile-based dashboard with drag-and-drop reordering</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 text-primary">•</span>
                <span>Real-time data from GitHub API with intelligent caching</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 text-primary">•</span>
                <span>Historical trends for commits, PRs, and workflow runs</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 text-primary">•</span>
                <span>Drill-down modals for detailed insights</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 text-primary">•</span>
                <span>Dark mode support and responsive design</span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
