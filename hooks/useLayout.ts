'use client';

import { useState, useEffect, useCallback } from 'react';
import type { DashboardLayout } from '@/types/dashboard';

const DEFAULT_TILE_ORDER = [
  'repositories',
  'security-advisories',
  'dependabot-alerts',
  'pull-requests',
  'commits',
  'workflows',
];

/**
 * useLayout Hook
 * 
 * Manages dashboard layout state with persistence to localStorage and API
 * Implements US5 - layout customization and persistence
 */
export function useLayout() {
  const [layout, setLayout] = useState<DashboardLayout | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Load layout from API
   */
  const loadLayout = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch('/api/layout');
      
      if (!response.ok) {
        throw new Error('Failed to load layout');
      }

      const data = await response.json();
      setLayout(data);

      // Also save to localStorage for offline access
      localStorage.setItem('dashboard-layout', JSON.stringify(data));
    } catch (err) {
      console.error('Error loading layout:', err);
      setError(err instanceof Error ? err.message : 'Failed to load layout');
      
      // Try to load from localStorage as fallback
      const cached = localStorage.getItem('dashboard-layout');
      if (cached) {
        try {
          setLayout(JSON.parse(cached));
        } catch {
          // Invalid cached data, use default
          setLayout({
            userId: '',
            tileOrder: DEFAULT_TILE_ORDER,
            hiddenTiles: [],
            lastModified: new Date().toISOString(),
            version: 1,
          });
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Load layout from API on mount
   */
  useEffect(() => {
    loadLayout();
  }, [loadLayout]);

  /**
   * Save layout to API and localStorage
   */
  const saveLayout = useCallback(async (newTileOrder: string[]) => {
    try {
      const updatedLayout: Partial<DashboardLayout> = {
        tileOrder: newTileOrder,
        hiddenTiles: layout?.hiddenTiles || [],
      };

      // Save to API
      const response = await fetch('/api/layout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedLayout),
      });

      if (!response.ok) {
        throw new Error('Failed to save layout');
      }

      const data = await response.json();
      setLayout(data);

      // Also save to localStorage
      localStorage.setItem('dashboard-layout', JSON.stringify(data));
    } catch (err) {
      console.error('Error saving layout:', err);
      setError(err instanceof Error ? err.message : 'Failed to save layout');
      
      // Still update local state even if API fails
      if (layout) {
        const updatedLayout = {
          ...layout,
          tileOrder: newTileOrder,
          lastModified: new Date().toISOString(),
        };
        setLayout(updatedLayout);
        localStorage.setItem('dashboard-layout', JSON.stringify(updatedLayout));
      }
    }
  }, [layout]);

  /**
   * Reset layout to default order
   */
  const resetLayout = useCallback(async () => {
    await saveLayout(DEFAULT_TILE_ORDER);
  }, [saveLayout]);

  return {
    layout,
    isLoading,
    error,
    saveLayout,
    resetLayout,
    reloadLayout: loadLayout,
  };
}
