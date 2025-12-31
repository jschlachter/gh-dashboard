/**
 * NextAuth route handlers
 * Implements authentication flow for GitHub dashboard
 */

import { handlers } from "@/lib/auth";

// Export route handlers for Next.js App Router
export const { GET, POST } = handlers;
