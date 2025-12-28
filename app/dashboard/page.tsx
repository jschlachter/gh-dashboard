import { redirect } from 'next/navigation';
import { auth } from '@/app/api/auth/[...nextauth]/route';
import DashboardGrid from '@/app/components/DashboardGrid';
import { ThemeToggle } from '@/app/components/ThemeToggle';

/**
 * Dashboard Page (Server Component)
 * 
 * Main dashboard page that displays GitHub repository data in customizable tiles.
 * Implements FR-001 (authentication check) and serves as the entry point for US1.
 */
export default async function DashboardPage() {
  // Check authentication
  const session = await auth();

  if (!session) {
    // Redirect to landing page if not authenticated
    redirect('/');
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-2">
              Monitor your GitHub repositories, security alerts, and activity
            </p>
          </div>
          <ThemeToggle />
        </div>

        {/* Dashboard Grid - Client Component */}
        <DashboardGrid />
      </div>
    </div>
  );
}
