"use client";

import { useState, useTransition } from "react";

import {
  deleteProduct,
  toggleProductActive,
} from "@/app/admin/(panel)/products/actions";

export function ProductRowActions({
  productId,
  isActive,
}: {
  productId: string;
  isActive: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex items-center justify-end gap-2">
      {error && (
        <span className="max-w-48 truncate text-xs text-red-500" title={error}>
          {error}
        </span>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            await toggleProductActive(productId);
          })
        }
        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
          isActive
            ? "border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400"
            : "border-emerald-300 text-emerald-600 hover:bg-emerald-50"
        }`}
      >
        {isActive ? "Deactivate" : "Activate"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Delete this product? This cannot be undone.")) {
            return;
          }
          startTransition(async () => {
            const result = await deleteProduct(productId);
            setError(result?.error ?? null);
          });
        }}
        className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-500 transition hover:bg-red-50 disabled:opacity-50"
      >
        Delete
      </button>
    </div>
  );
}
