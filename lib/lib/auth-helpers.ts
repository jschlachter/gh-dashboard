/**
 * Authentication session helper utilities for API routes
 * Provides functions to get authenticated user session and access token
 */

import { auth } from "@/app/api/auth/[...nextauth]/route";

/**
 * Get the current authenticated session
 * Returns null if user is not authenticated
 */
export async function getSession() {
  return await auth();
}

/**
 * Get the current authenticated user's access token
 * Throws error if user is not authenticated
 */
export async function getAccessToken(): Promise<string> {
  const session = await auth();

  if (!session?.accessToken) {
    throw new Error("Unauthorized: No access token found in session");
  }

  return session.accessToken;
}

/**
 * Get the current authenticated user's ID
 * Throws error if user is not authenticated
 */
export async function getUserId(): Promise<string> {
  const session = await auth();

  if (!session?.user?.id) {
    throw new Error("Unauthorized: No user ID found in session");
  }

  return session.user.id;
}

/**
 * Require authentication for an API route
 * Returns session or throws error with appropriate status code
 */
export async function requireAuth() {
  const session = await auth();

  if (!session || !session.user) {
    throw new AuthenticationError("You must be logged in to access this endpoint");
  }

  if (!session.accessToken) {
    throw new AuthenticationError("No GitHub access token found. Please sign in again.");
  }

  return session;
}

/**
 * Custom error class for authentication failures
 */
export class AuthenticationError extends Error {
  public status: number = 401;

  constructor(message: string) {
    super(message);
    this.name = "AuthenticationError";
  }
}
