import { NextRequest, NextResponse } from 'next/server';
import { auth } from '../auth/[...nextauth]/route';
import type { DashboardLayout } from '@/types/dashboard';
import * as fs from 'fs/promises';
import * as path from 'path';

const LAYOUT_DATA_DIR = path.join(process.cwd(), '.data');
const LAYOUT_FILE_PATH = path.join(LAYOUT_DATA_DIR, 'dashboard-layouts.json');

/**
 * Default tile order
 */
const DEFAULT_TILE_ORDER = [
  'security-advisories',
  'dependabot-alerts',
  'pull-requests',
  'commits',
  'workflows',
];

/**
 * Ensure data directory exists
 */
async function ensureDataDirectory() {
  try {
    await fs.mkdir(LAYOUT_DATA_DIR, { recursive: true });
  } catch {
    // Directory already exists or cannot be created
  }
}

/**
 * Load all layouts from file
 */
async function loadLayouts(): Promise<Record<string, DashboardLayout>> {
  try {
    const data = await fs.readFile(LAYOUT_FILE_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    // File doesn't exist or is invalid - return empty object
    return {};
  }
}

/**
 * Save all layouts to file
 */
async function saveLayouts(layouts: Record<string, DashboardLayout>): Promise<void> {
  await ensureDataDirectory();
  await fs.writeFile(LAYOUT_FILE_PATH, JSON.stringify(layouts, null, 2), 'utf-8');
}

/**
 * GET /api/layout
 * 
 * Loads the saved dashboard layout for the authenticated user
 * Returns default layout if none exists
 */
export async function GET() {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const layouts = await loadLayouts();
    const userLayout = layouts[userId];

    // Return user layout if exists, otherwise return default
    const layout: DashboardLayout = userLayout || {
      userId,
      tileOrder: DEFAULT_TILE_ORDER,
      hiddenTiles: [],
      lastModified: new Date().toISOString(),
      version: 1,
    };

    return NextResponse.json(layout);
  } catch (error) {
    console.error('Error loading layout:', error);
    return NextResponse.json(
      { error: 'Failed to load layout' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/layout
 * 
 * Saves the dashboard layout for the authenticated user
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const body = await req.json();

    // Validate tile order array
    if (!Array.isArray(body.tileOrder)) {
      return NextResponse.json(
        { error: 'Invalid layout: tileOrder must be an array' },
        { status: 400 }
      );
    }

    // Load existing layouts
    const layouts = await loadLayouts();

    // Create/update user layout
    const layout: DashboardLayout = {
      userId,
      tileOrder: body.tileOrder,
      hiddenTiles: body.hiddenTiles || [],
      lastModified: new Date().toISOString(),
      version: 1,
    };

    // Save to file
    layouts[userId] = layout;
    await saveLayouts(layouts);

    return NextResponse.json(layout);
  } catch (error) {
    console.error('Error saving layout:', error);
    return NextResponse.json(
      { error: 'Failed to save layout' },
      { status: 500 }
    );
  }
}
