// tondest.com wizard: Additional Service → Booking Form → Payment → Result.
const STEPS = ["Additional Service", "Booking Form", "Payment", "Result"] as const;

export function Stepper({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Checkout progress">
      {STEPS.map((step, index) => {
        const number = index + 1;
        const done = number < current;
        const active = number === current;
        return (
          <li
            aria-current={active ? "step" : undefined}
            aria-label={step}
            key={step}
            className="flex items-center gap-2"
          >
            {index > 0 && (
              <span
                aria-hidden
                className={`h-px w-6 sm:w-10 ${done || active ? "bg-blue-500" : "bg-ivory-300"}`}
              />
            )}
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                done
                  ? "bg-blue-50 text-blue-600"
                  : active
                    ? "bg-blue-600 text-white ring-4 ring-blue-50"
                    : "bg-ivory-100 text-slate-500"
              }`}
            >
              {done ? "✓" : number}
            </span>
            <span
              className={`hidden text-sm sm:block ${
                active
                  ? "max-sm:inline text-xs font-semibold text-navy-900"
                  : "text-slate-500"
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
