import NextAuth from "next-auth";

import authConfig from "@/auth.config";

// Next.js 16 renamed middleware.ts to proxy.ts.
// Uses the edge-safe config only (no Prisma/bcrypt imports) — the
// `authorized` callback in auth.config.ts decides access:
//   - /admin/_/signin stays public (folder on disk: app/admin/%5F/signin)
//   - every other /admin/* path requires a session (admin-only auth),
//     otherwise the user is redirected to /admin/_/signin
// Note: `export const proxy = ...` must stay a plain const export —
// Next's build-time validator does not recognize destructured exports.
const { auth } = NextAuth(authConfig);

export const proxy = auth;

export const config = {
  matcher: ["/admin/:path*"],
};
