// Pickup/return time choices for car rental (half-hour slots, tondest-style).
export const RENTAL_TIME_OPTIONS: string[] = (() => {
  const options: string[] = [];
  for (let hour = 6; hour <= 22; hour++) {
    options.push(`${String(hour).padStart(2, "0")}:00`);
    if (hour < 22) options.push(`${String(hour).padStart(2, "0")}:30`);
  }
  return options;
})();

export function isRentalTime(value: string | undefined): value is string {
  return !!value && RENTAL_TIME_OPTIONS.includes(value);
}
