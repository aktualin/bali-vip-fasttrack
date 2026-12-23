"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LookupForm({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    router.push(`/cek-booking?code=${encodeURIComponent(trimmed)}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-end"
    >
      <label className="flex-1">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Booking code / Invoice number
        </span>
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="BVF-XXXXXXXX"
          className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 font-mono text-sm uppercase focus:border-sky-600 focus:outline-none"
        />
      </label>
      <button
        type="submit"
        className="rounded-lg bg-sky-600 px-8 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
      >
        Check
      </button>
    </form>
  );
}
