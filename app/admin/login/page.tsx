import type { Metadata } from "next";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Admin Login — Bali VIP Fasttrack",
};

// Fully static shell: no session read here, so cacheComponents prerenders it.
export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4">
      <div className="form-panel w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Admin Login
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Sign in to manage Bali VIP Fasttrack.
        </p>
        <LoginForm />
      </div>
    </div>
  );
}
