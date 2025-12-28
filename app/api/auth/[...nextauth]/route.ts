/**
 * NextAuth configuration with GitHub OAuth provider
 * Implements authentication flow for GitHub dashboard
 */

import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";

const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          // Request necessary scopes for GitHub API access
          scope: "repo read:user read:org",
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      // Persist GitHub access token and user ID to JWT
      if (account) {
        token.accessToken = account.access_token;
        token.id = profile?.id?.toString() || token.sub;
      }
      return token;
    },
    async session({ session, token }) {
      // Add access token and user ID to session for API routes
      if (token.accessToken) {
        session.accessToken = token.accessToken as string;
      }
      if (token.id) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },
  pages: {
    signIn: "/",
    error: "/",
  },
});

// Export route handlers for Next.js App Router
export const GET = handlers.GET;
export const POST = handlers.POST;

// Export auth helpers for use in other files
export { signIn, signOut, auth };
