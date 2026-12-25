import { Check } from "lucide-react";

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
      className="mb-6 flex w-full justify-center rounded-full bg-card px-3 py-2 ring-1 ring-foreground/10"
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
              className={`absolute top-[13px] right-1/2 h-0.5 w-full ${
                index < current ? "bg-primary/60" : "bg-border"
              }`}
            />
          )}
          <span
            className={`z-10 grid size-[26px] place-items-center rounded-full text-sm ring-2 ring-card ${
              index + 1 === current
                ? "bg-primary text-primary-foreground ring-4 ring-muted"
                : index < current
                  ? "bg-primary/60 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
            }`}
          >
            {index < current - 1 && <Check className="size-3.5" />}
          </span>
          <span
            className={
              index + 1 === current ? "text-foreground" : "text-muted-foreground"
            }
          >
            {step}
          </span>
        </li>
      ))}
    </ol>
  );
}
