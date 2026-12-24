// Country dial codes for the booking form phone field — same list and order
// as tondest.com's checkout (default +62 ID). Isomorphic: imported by both
// the client form and the server action's zod schema.

export const PHONE_COUNTRY_CODES = [
  { code: "+62", label: "+62 ID" },
  { code: "+65", label: "+65 SG" },
  { code: "+60", label: "+60 MY" },
  { code: "+66", label: "+66 TH" },
  { code: "+1", label: "+1 US" },
  { code: "+61", label: "+61 AU" },
  { code: "+44", label: "+44 UK" },
  { code: "+91", label: "+91 IN" },
  { code: "+86", label: "+86 CN" },
  { code: "+81", label: "+81 JP" },
  { code: "+82", label: "+82 KR" },
  { code: "+84", label: "+84 VN" },
  { code: "+63", label: "+63 PH" },
  { code: "+49", label: "+49 DE" },
  { code: "+33", label: "+33 FR" },
  { code: "+31", label: "+31 NL" },
  { code: "+971", label: "+971 AE" },
  { code: "+966", label: "+966 SA" },
  { code: "+852", label: "+852 HK" },
  { code: "+886", label: "+886 TW" },
] as const;

export const PHONE_COUNTRY_CODE_VALUES = PHONE_COUNTRY_CODES.map(
  (entry) => entry.code,
);

export const DEFAULT_PHONE_COUNTRY_CODE = "+62";
