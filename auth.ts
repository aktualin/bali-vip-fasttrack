import "server-only";

import { compare } from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";

import authConfig from "@/auth.config";
import { prisma } from "@/lib/prisma";

const credentialsSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(1),
});

/**
 * Full NextAuth (Auth.js v5) configuration — Node runtime only.
 * Import { auth, signIn, signOut, handlers } from here in Server Components,
 * Server Actions, and Route Handlers. The edge-safe subset lives in
 * auth.config.ts and is what proxy.ts uses.
 *
 * Authentication is admin-only: the only accounts in the database are
 * administrators (see prisma AdminUser). Public visitors never sign in.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const admin = await prisma.adminUser.findUnique({ where: { email } });
        if (!admin) return null;

        const passwordValid = await compare(password, admin.passwordHash);
        if (!passwordValid) return null;

        return { id: admin.id, email: admin.email, name: admin.name };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    session({ session, token }) {
      if (session.user) session.user.id = token.sub ?? "";
      return session;
    },
  },
});
