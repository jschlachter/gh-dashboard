import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import DashboardGrid from '@/app/components/DashboardGrid';
import DashboardHeader from '@/app/components/DashboardHeader';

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
        {/* Header with global refresh and repository filter */}
        <DashboardHeader />

        {/* Dashboard Grid - Client Component */}
        <DashboardGrid />
      </div>
    </div>
  );
}
