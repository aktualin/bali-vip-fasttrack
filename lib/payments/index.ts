// Legacy payment routes are disabled. Only Xendit may settle online bookings.
export function mockPaymentsAllowed() {
  return false;
}
