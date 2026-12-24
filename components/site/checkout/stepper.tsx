// tondest.com wizard: Additional Service → Booking Form → Payment → Result.
const STEPS = [
  "Additional Service",
  "Booking Form",
  "Payment",
  "Result",
] as const;

export function Stepper({ current }: { current: number }) {
  return (
    <ol
      className="mb-[26px] flex justify-center rounded-full border border-slate-200 bg-white px-3 py-2"
      aria-label="Checkout progress"
    >
      {STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={current === index + 1 ? "step" : undefined}
          className="relative flex w-1/4 max-w-[137px] flex-col items-center gap-1.5 text-center text-[10px] font-semibold sm:text-[11px]"
        >
          {index > 0 && (
            <span
              aria-hidden
              className={`absolute top-[13px] right-1/2 h-0.5 w-full ${index < current ? "bg-cyan-500" : "bg-slate-200"}`}
            />
          )}
          <span
            className={`z-10 grid size-[26px] place-items-center rounded-full text-sm text-white ring-2 ring-white ${index + 1 === current ? "bg-[#182550] ring-4 ring-slate-200" : index < current ? "bg-cyan-500" : "bg-slate-300"}`}
          >
            {index < current - 1 && "✓"}
          </span>
          <span
            className={
              index + 1 === current ? "text-[#182550]" : "text-slate-500"
            }
          >
            {step}
          </span>
        </li>
      ))}
    </ol>
  );
}
