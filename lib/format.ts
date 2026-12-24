const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const idr = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const dateMedium = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

const dateTimeMedium = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Makassar",
});

export function formatUsd(amount: number): string {
  return usd.format(amount);
}

export function formatIdr(amount: number): string {
  return idr.format(amount);
}

export function formatDate(date: Date): string {
  return dateMedium.format(date);
}

export function formatDateTime(date: Date): string {
  return dateTimeMedium.format(date);
}

/** "PAYMENT_PAID" → "Payment Paid" — for status badges and labels. */
export function humanizeEnum(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** "2 Adult, 1 Child, 0 Infant" style breakdown for bookings. */
export function passengerBreakdown(
  adults: number,
  children: number,
  infants: number,
): string {
  const parts = [
    `${adults} Adult${adults === 1 ? "" : "s"}`,
    `${children} Child${children === 1 ? "" : "ren"}`,
    `${infants} Infant${infants === 1 ? "" : "s"}`,
  ];
  return parts.join(", ");
}
