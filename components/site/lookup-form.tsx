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
      className="form-panel flex flex-col gap-4 sm:flex-row sm:items-end"
    >
      <label className="flex-1">
        <span className="field-label">Booking code</span>
        <input
          required
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="BVF-XXXXXXXX"
          className="field font-mono uppercase"
        />
      </label>
      <button type="submit" className="primary-action">
        Check booking
      </button>
    </form>
  );
}
