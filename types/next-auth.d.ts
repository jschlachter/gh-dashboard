import { DefaultSession } from "next-auth";

declare module "next-auth" {
  /**
   * Extends the built-in session types to include GitHub access token
   */
  interface Session {
    accessToken?: string;
    user: {
      id: string;
    } & DefaultSession["user"];
  }

  /**
   * Extends the built-in user types to include GitHub user ID
   */
  interface User {
    id: string;
  }
}

declare module "next-auth/jwt" {
  /**
   * Extends the JWT token to include GitHub access token and user ID
   */
  interface JWT {
    accessToken?: string;
    id?: string;
  }
}
