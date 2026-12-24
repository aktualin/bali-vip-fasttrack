import { lineCents, type AddonCharge } from "@/lib/booking-pricing";
import { formatUsd } from "@/lib/format";

/** The snapshot already includes the passenger multiplier. Never re-price from the catalog. */
export function AddonBreakdown({
  items,
  passengers,
}: {
  items: (AddonCharge & {
    id?: string;
    addonId?: string | null;
    groupName?: string | null;
  })[];
  passengers: number;
}) {
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((line) => {
        const perPerson =
          line.pricing === "PER_PERSON" && line.quantity % passengers === 0;
        const units = perPerson ? line.quantity / passengers : line.quantity;
        return (
          <li
            key={line.id ?? line.addonId}
            className="flex items-start justify-between gap-2 py-3 text-[13px]"
          >
            <span className="min-w-0 break-words">
              <span className="block font-semibold text-navy-900">
                {line.name}
              </span>
              <span className="block text-xs text-slate-600">
                {formatUsd(Number(line.unitPriceUsd))} × {units}
                {perPerson &&
                  ` × ${passengers} ${passengers === 1 ? "guest" : "guests"}`}
              </span>
            </span>
            <strong className="shrink-0 tabular-nums text-cyan-700">
              {formatUsd(lineCents(line) / 100)}
            </strong>
          </li>
        );
      })}
    </ul>
  );
}
