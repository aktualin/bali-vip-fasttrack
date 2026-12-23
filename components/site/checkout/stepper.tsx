const STEPS = ["Details", "Payment", "Confirmation"] as const;

export function Stepper({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Checkout progress">
      {STEPS.map((step, index) => {
        const number = index + 1;
        const done = number < current;
        const active = number === current;
        return (
          <li key={step} className="flex items-center gap-2">
            {index > 0 && (
              <span
                aria-hidden
                className={`h-px w-6 sm:w-10 ${done || active ? "bg-sky-500" : "bg-zinc-200"}`}
              />
            )}
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                done
                  ? "bg-sky-600 text-white"
                  : active
                    ? "bg-sky-600 text-white ring-4 ring-sky-100"
                    : "bg-zinc-100 text-zinc-400"
              }`}
            >
              {done ? "✓" : number}
            </span>
            <span
              className={`hidden text-sm sm:block ${
                active ? "font-semibold text-zinc-950" : "text-zinc-400"
              }`}
            >
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
