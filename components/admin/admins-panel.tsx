"use client";

import { useActionState, useState, useTransition } from "react";

import {
  createAdmin,
  deleteAdmin,
  type AdminFormState,
} from "@/app/admin/(panel)/admins/actions";

export interface AdminRow {
  id: string;
  email: string;
  name: string | null;
}

const initialState: AdminFormState = { error: null };

const inputClass =
  "mt-1 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";

export function AdminsPanel({
  admins,
  currentAdminId,
}: {
  admins: AdminRow[];
  currentAdminId: string;
}) {
  const [state, formAction, pending] = useActionState(createAdmin, initialState);
  const [deletePending, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section>
        <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
          Admin accounts
        </h2>
        <ul className="mt-4 divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-900 dark:border-zinc-800 dark:bg-zinc-950">
          {admins.map((admin) => (
            <li
              key={admin.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {admin.email}
                  {admin.id === currentAdminId && (
                    <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-700">
                      you
                    </span>
                  )}
                </p>
                {admin.name && (
                  <p className="text-xs text-zinc-400">{admin.name}</p>
                )}
              </div>
              <button
                type="button"
                disabled={deletePending || admin.id === currentAdminId}
                onClick={() => {
                  if (!window.confirm(`Delete admin ${admin.email}?`)) return;
                  startDelete(async () => {
                    setDeleteError(null);
                    const result = await deleteAdmin(admin.id);
                    if (result?.error) setDeleteError(result.error);
                  });
                }}
                className="shrink-0 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
        {deleteError && (
          <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            {deleteError}
          </p>
        )}
      </section>

      <section>
        <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
          Add admin
        </h2>
        <form
          action={formAction}
          className="mt-4 space-y-4 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
        >
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Name
            </span>
            <input name="name" className={inputClass} />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Email *
            </span>
            <input name="email" type="email" required className={inputClass} />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Password * (min 8 characters)
            </span>
            <input name="password" type="password" required minLength={8} className={inputClass} />
          </label>
          {state.error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400">
              {state.error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
          >
            {pending ? "Creating…" : "Create admin"}
          </button>
        </form>
      </section>
    </div>
  );
}
