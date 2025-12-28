/**
 * Historical data persistence module
 * Implements file-based storage for GitHub trends (daily/weekly/monthly)
 * Storage location: .data/github-history.json
 */

import fs from "fs/promises";
import path from "path";
import type { HistoricalData } from "@/types/dashboard";
import type { Commit, PullRequest, WorkflowRun } from "@/types/github";

const DATA_DIR = path.join(process.cwd(), ".data");
const HISTORY_FILE = path.join(DATA_DIR, "github-history.json");

// Keep data for 90 days
const DATA_RETENTION_DAYS = 90;

/**
 * Ensure the .data directory exists
 */
async function ensureDataDir(): Promise<void> {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

/**
 * Load historical data from file
 * Returns empty structure if file doesn't exist
 */
export async function loadHistoricalData(
  userId: string
): Promise<HistoricalData> {
  try {
    await ensureDataDir();
    const content = await fs.readFile(HISTORY_FILE, "utf-8");
    const allData: Record<string, HistoricalData> = JSON.parse(content);

    return (
      allData[userId] || {
        userId,
        repositories: {},
        lastUpdated: new Date().toISOString(),
      }
    );
  } catch (error) {
    // File doesn't exist or is corrupted - return empty structure
    return {
      userId,
      repositories: {},
      lastUpdated: new Date().toISOString(),
    };
  }
}

/**
 * Save historical data to file
 */
export async function saveHistoricalData(
  data: HistoricalData
): Promise<void> {
  try {
    await ensureDataDir();

    // Load existing data
    let allData: Record<string, HistoricalData> = {};
    try {
      const content = await fs.readFile(HISTORY_FILE, "utf-8");
      allData = JSON.parse(content);
    } catch {
      // File doesn't exist yet
    }

    // Update user's data
    allData[data.userId] = data;

    // Write back to file
    await fs.writeFile(HISTORY_FILE, JSON.stringify(allData, null, 2), "utf-8");
  } catch (error) {
    console.error("Failed to save historical data:", error);
    throw new Error("Failed to persist historical data");
  }
}

/**
 * Append new commits to historical data
 */
export async function appendCommits(
  userId: string,
  repositoryId: number,
  commits: Commit[]
): Promise<void> {
  const data = await loadHistoricalData(userId);

  if (!data.repositories[repositoryId]) {
    data.repositories[repositoryId] = {
      commits: [],
      pullRequests: [],
      workflows: [],
    };
  }

  // Add new commits (avoid duplicates by SHA)
  const existingShas = new Set(
    data.repositories[repositoryId].commits.map((c) => c.sha)
  );

  const newCommits = commits
    .filter((c) => !existingShas.has(c.sha))
    .map((c) => ({
      sha: c.sha,
      timestamp: c.timestamp,
      message: c.message,
    }));

  data.repositories[repositoryId].commits.push(...newCommits);

  // Clean up old data (keep only last 90 days)
  data.repositories[repositoryId].commits = cleanupOldData(
    data.repositories[repositoryId].commits,
    (item) => new Date(item.timestamp)
  );

  data.lastUpdated = new Date().toISOString();
  await saveHistoricalData(data);
}

/**
 * Append new pull requests to historical data
 */
export async function appendPullRequests(
  userId: string,
  repositoryId: number,
  pullRequests: PullRequest[]
): Promise<void> {
  const data = await loadHistoricalData(userId);

  if (!data.repositories[repositoryId]) {
    data.repositories[repositoryId] = {
      commits: [],
      pullRequests: [],
      workflows: [],
    };
  }

  // Add new PRs (avoid duplicates by ID)
  const existingIds = new Set(
    data.repositories[repositoryId].pullRequests.map((pr) => pr.id)
  );

  const newPRs = pullRequests
    .filter((pr) => !existingIds.has(pr.id))
    .map((pr) => ({
      id: pr.id,
      number: pr.number,
      state: pr.state,
      createdAt: pr.createdAt,
      mergedAt: pr.mergedAt,
    }));

  data.repositories[repositoryId].pullRequests.push(...newPRs);

  // Clean up old data
  data.repositories[repositoryId].pullRequests = cleanupOldData(
    data.repositories[repositoryId].pullRequests,
    (item) => new Date(item.createdAt)
  );

  data.lastUpdated = new Date().toISOString();
  await saveHistoricalData(data);
}

/**
 * Append new workflow runs to historical data
 */
export async function appendWorkflows(
  userId: string,
  repositoryId: number,
  workflows: WorkflowRun[]
): Promise<void> {
  const data = await loadHistoricalData(userId);

  if (!data.repositories[repositoryId]) {
    data.repositories[repositoryId] = {
      commits: [],
      pullRequests: [],
      workflows: [],
    };
  }

  // Add new workflow runs (avoid duplicates by ID)
  const existingIds = new Set(
    data.repositories[repositoryId].workflows.map((w) => w.id)
  );

  const newWorkflows = workflows
    .filter((w) => !existingIds.has(w.id))
    .map((w) => ({
      id: w.id,
      workflowName: w.workflowName,
      conclusion: w.conclusion,
      startedAt: w.startedAt,
      duration: w.duration,
    }));

  data.repositories[repositoryId].workflows.push(...newWorkflows);

  // Clean up old data
  data.repositories[repositoryId].workflows = cleanupOldData(
    data.repositories[repositoryId].workflows,
    (item) => new Date(item.startedAt)
  );

  data.lastUpdated = new Date().toISOString();
  await saveHistoricalData(data);
}

/**
 * Clean up data older than retention period
 */
function cleanupOldData<T>(
  items: T[],
  getDate: (item: T) => Date
): T[] {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - DATA_RETENTION_DAYS);

  return items.filter((item) => getDate(item) >= cutoffDate);
}

/**
 * Get historical data for a specific repository
 */
export async function getRepositoryHistory(
  userId: string,
  repositoryId: number
): Promise<{
  commits: Array<{ sha: string; timestamp: string; message: string }>;
  pullRequests: Array<{
    id: number;
    number: number;
    state: string;
    createdAt: string;
    mergedAt: string | null;
  }>;
  workflows: Array<{
    id: number;
    workflowName: string;
    conclusion: string | null;
    startedAt: string;
    duration: number | null;
  }>;
}> {
  const data = await loadHistoricalData(userId);

  return (
    data.repositories[repositoryId] || {
      commits: [],
      pullRequests: [],
      workflows: [],
    }
  );
}

/**
 * Delete all historical data for a user
 */
export async function deleteUserData(userId: string): Promise<void> {
  try {
    await ensureDataDir();
    const content = await fs.readFile(HISTORY_FILE, "utf-8");
    const allData: Record<string, HistoricalData> = JSON.parse(content);

    delete allData[userId];

    await fs.writeFile(HISTORY_FILE, JSON.stringify(allData, null, 2), "utf-8");
  } catch {
    // File doesn't exist or user not found - nothing to delete
  }
}
