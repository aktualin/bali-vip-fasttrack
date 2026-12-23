"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="ml-3 rounded-md border border-zinc-300 px-2 py-1 font-medium text-zinc-600 hover:border-sky-600 hover:text-sky-600 print:hidden"
    >
      Print
    </button>
  );
}
