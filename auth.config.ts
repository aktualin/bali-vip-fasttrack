import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe NextAuth configuration.
 *
 * This file must NOT import Prisma, bcryptjs, or anything Node-only, because
 * it is loaded by `proxy.ts`, which runs in the edge/middleware runtime.
 * The full Node-side config (Credentials provider + database) lives in
 * `auth.ts`, which spreads this object and overrides `providers`.
 *
 * Auth is admin-only: the only accounts that exist are administrators, and
 * public visitors never sign in — so holding a session at all implies admin.
 */
export default {
  providers: [],
  pages: {
    signIn: "/admin/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    // Runs in the proxy for every matched request (see proxy.ts `matcher`).
    // This is an optimistic UX check only — real enforcement lives in
    // requireAdmin() and inside each admin route handler.
    authorized({ request, auth }) {
      // Keep the login page public to avoid an infinite redirect loop
      // (a redirect target must never be protected by this callback).
      if (request.nextUrl.pathname === "/admin/login") return true;

      // Returning false redirects to pages.signIn (/admin/login).
      return !!auth?.user;
    },
  },
} satisfies NextAuthConfig;
