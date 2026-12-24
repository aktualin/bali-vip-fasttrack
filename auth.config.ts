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
    signIn: "/admin/_/signin",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    // Runs in the proxy for every matched request (see proxy.ts `matcher`).
    // This is an optimistic UX check only — real enforcement lives in
    // requireAdmin() and inside each admin route handler.
    authorized({ request, auth }) {
      // Keep the sign-in page public to avoid an infinite redirect loop
      // (a redirect target must never be protected by this callback).
      // The URL segment `_` lives in an `%5F` folder on disk (Next private-folder
      // escape hatch); pathname arrives decoded here, but accept both forms.
      const { pathname } = request.nextUrl;
      if (pathname === "/admin/_/signin" || pathname === "/admin/%5F/signin") {
        return true;
      }

      // Returning false redirects to pages.signIn (/admin/_/signin).
      return !!auth?.user;
    },
  },
} satisfies NextAuthConfig;
