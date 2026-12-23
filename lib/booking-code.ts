import { randomBytes } from "node:crypto";

// Unambiguous alphabet: no 0/O, 1/I/L confusion when read over the phone.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

/** Guest-facing booking reference, e.g. "BVF-K7QM3X9P". */
export function generateBookingCode(): string {
  return `BVF-${randomCode(8)}`;
}

/** Voucher code issued when an admin confirms a booking. */
export function generateVoucherCode(): string {
  return randomCode(12);
}

/** Gateway order id — unique per payment attempt of a booking. */
export function generateOrderId(bookingCode: string, attempt: number): string {
  return `${bookingCode}-${attempt}`;
}
