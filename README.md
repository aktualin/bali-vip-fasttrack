# Bali VIP Fasttrack

Marketplace layanan VIP bandara (fast track, meet & greet, lounge, transfer,
eVOA) — dibangun dengan Next.js 16 (App Router), Prisma 7 + PostgreSQL, dan
NextAuth v5 **khusus admin**. Alur pengunjung: cari layanan → detail produk →
booking (tanpa login) → bayar via Midtrans → terima voucher → cek status
booking. Pengunjung publik **tidak pernah login**; hanya admin yang punya akun.

## Tech stack

- **Next.js 16.5** — App Router, Turbopack, Cache Components + Partial Prefetching
- **React 19**, **TypeScript** strict, **Tailwind CSS v4**
- **Prisma 7** — generator `prisma-client` + driver adapter `@prisma/adapter-pg`
- **PostgreSQL** lokal (tanpa Docker)
- **NextAuth v5** — Credentials (email + password bcrypt), JWT session, admin-only
- **Midtrans** (Snap) — pembayaran; arsitektur modular siap PayPal
- **zod** — validasi di semua boundary (action, API, webhook)

## Prasyarat

- Node.js 20+
- PostgreSQL lokal (setup ini: user `postgres` / password `postgres`)

```bash
createdb -h localhost -U postgres bali_vip_fast_track
```

## Setup

```bash
npm install                 # deps + prisma generate (postinstall)
cp .env.example .env        # isi semua nilai
npm run db:migrate          # buat tabel
npm run db:seed             # admin awal + 8 bandara + 10 produk + 3 booking contoh
npm run dev                 # http://localhost:3000
```

**Login admin:** http://localhost:3000/admin/login —
`admin@bali-vip-fasttrack.test` / `Admin123!`
(override: `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).

### Environment (.env)

| Variabel | Keterangan |
| --- | --- |
| `DATABASE_URL` | Koneksi PostgreSQL |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `PAYMENT_PROVIDER` | `midtrans` (default); `paypal` = stub, belum aktif |
| `MIDTRANS_SERVER_KEY` / `MIDTRANS_CLIENT_KEY` | Dari dashboard.midtrans.com |
| `MIDTRANS_IS_PRODUCTION` | `false` = sandbox. **Penting:** key yang ada saat ini terverifikasi sebagai key PRODUKSI — untuk uji coba tanpa uang sungguhan, ambil key sandbox dari dashboard |
| `USD_TO_IDR_RATE` | Konversi USD→IDR saat menagih via Midtrans (Midtrans menagih integer IDR) |
| `WHATSAPP_NUMBER` | Tombol chat (format internasional, angka saja) |

Webhook Midtrans (produksi): daftarkan `https://<domain>/api/webhooks/midtrans`
di dashboard Midtrans → Configuration → Webhook.

## Alur booking (publik, tanpa login)

1. **`/`** — hero + pencarian (bandara, tanggal, penumpang) + katalog
2. **`/cari/airport-service?airport=DPS&date=...`** — hasil pencarian
3. **`/airport/<slug>`** — detail layanan + panel booking (tanggal, counter
   Adult/Child/Infant, total live). Total **selalu dihitung ulang di server**.
4. **`/booking/<KODE>`** — checkout 3 langkah:
   - **Details**: nama penumpang (sesuai dokumen), flight, kontak
   - **Payment**: Midtrans Snap popup (kartu/VA/e-wallet/QRIS)
   - **Confirmation**: status + kode booking
5. Webhook Midtrans memverifikasi signature (sha512) → booking jadi
   `PAYMENT_PAID`
6. Admin mengonfirmasi → status `CONFIRMED` + **voucher terbit otomatis**
7. **`/cek-booking?code=BVF-XXXXXXXX`** — status & akses voucher
8. **`/voucher/<KODE>`** — voucher printable

Status booking: `PENDING → PAYMENT_PAID → CONFIRMED → COMPLETED`
(`CANCELLED` dari PENDING/PAYMENT_PAID/CONFIRMED). Transisi dijaga di server.

## Panel admin (`/admin`)

- **Dashboard** — total booking, revenue, menunggu konfirmasi, top produk
- **Bookings** — filter status, detail penumpang/pembayaran, transisi status,
  terbitkan voucher
- **Products** — CRUD lengkap (harga USD, inklusi/eksklusi, bandara, gambar,
  aktif/featured). Produk yang punya booking tidak bisa dihapus (nonaktifkan)
- **Admins** — buat/hapus akun admin (tidak bisa hapus diri sendiri/admin
  terakhir)

## Scripts

| Script | Fungsi |
| --- | --- |
| `npm run dev` / `build` / `start` / `lint` | dev / build produksi (+prisma generate) / serve / eslint |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:deploy` | `prisma migrate deploy` (produksi) |
| `npm run db:seed` | seed admin + katalog + booking contoh |
| `npm run db:generate` | regenerate Prisma Client |
| `npm run db:studio` | Prisma Studio (GUI DB) |

## Struktur penting

```
auth.config.ts        # NextAuth edge-safe (dipakai proxy.ts)
auth.ts               # NextAuth penuh (Credentials + Prisma, Node)
proxy.ts              # Next 16 proxy (ex-middleware): jaga /admin/*
lib/payments/         # adapter pembayaran modular: types, index (factory),
                      #   midtrans.ts (aktif), paypal.ts (stub)
lib/catalog.ts        # query produk `use cache` + cacheTag('products')
lib/bookings.ts       # baca booking (request-time, tanpa cache)
lib/admin-data.ts     # query panel admin
lib/auth-guard.ts     # requireAdmin() — cek otoritatif
app/(site)/           # situs publik: home, cari, airport, booking,
                      #   cek-booking, voucher, page/[slug], coming-soon
app/admin/(panel)/    # dashboard, products, bookings, admins (+ actions.ts)
app/api/              # auth, bookings/[code]/payment|status,
                      #   webhooks/midtrans, health
prisma/schema.prisma  # AdminUser, Airport, Product, Booking, Passenger, Payment
prisma7.config.ts     # config CLI Prisma 7 (URL datasource + seed)
```

## Catatan

- Prisma **7** (klasik: `schema.prisma` + `@prisma/client`), **bukan** CLI v8
  yang contract-first — abaikan banner upgrade ke 8.
- URL datasource Prisma ada di `prisma7.config.ts` (baca `.env`), bukan di
  schema. Client di-generate ke `lib/generated/prisma` (gitignored).
- Harga disimpan & ditampilkan dalam **USD**; Midtrans menagih IDR
  (`USD_TO_IDR_RATE`).
- `.env` jangan di-commit; `.env.example` adalah templat.
