# Bali VIP Fasttrack

Marketplace layanan VIP bandara (fast track, meet & greet, lounge) — dibangun dengan Next.js 16 (App Router), Prisma 7 + PostgreSQL, dan
NextAuth v5 **khusus admin**. Alur pengunjung: cari layanan → detail produk →
booking (tanpa login) → bayar via Xendit → terima voucher → cek status
booking. Pengunjung publik **tidak pernah login**; hanya admin yang punya akun.

## Tech stack

- **Next.js 16.5** — App Router, Turbopack, Cache Components + Partial Prefetching
- **React 19**, **TypeScript** strict, **Tailwind CSS v4**
- **Prisma 7** — generator `prisma-client` + driver adapter `@prisma/adapter-pg`
- **PostgreSQL** lokal (tanpa Docker)
- **NextAuth v5** — Credentials (email + password bcrypt), JWT session, admin-only
- **Xendit Payment Sessions** — pembayaran dalam IDR dengan kurs terkini (`lib/fx.ts`)
- **Add-on dinamis per layanan** — ekstra berharga (per booking / per penumpang) dikelola dari admin, dihitung ulang di server, dan di-snapshot ke booking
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

**Login admin:** http://localhost:3000/admin/_/signin —
`admin@bali-vip-fasttrack.test` / `Admin123!`
(override: `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).

### Environment (.env)

| Variabel | Keterangan |
| --- | --- |
| `DATABASE_URL` | Koneksi PostgreSQL |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `XENDIT_SECRET_KEY` | Kunci rahasia server dari akun Xendit. Mulai dengan kunci test `xnd_development_`. |
| `XENDIT_WEBHOOK_TOKEN` | Token verifikasi webhook dari akun Xendit yang sama |
| `APP_URL` | Origin HTTPS publik untuk kembali ke halaman booking |
| `LOCAL_TEST_RATES` | `true` hanya untuk uji dengan database lokal. Booking simulasi memerlukan kunci test. |
| `USD_TO_IDR_RATE` | Cadangan konversi USD→IDR bila API kurs publik tak terjangkau. Normalnya kurs diambil realtime (open.er-api.com → frankfurter.dev) via `lib/fx.ts`; gateway tetap menagih integer IDR |

Jalankan `npm run db:deploy`, `npm run db:generate`, lalu `npx tsx prisma/setup-bali.ts` pada database yang sudah ada. Perintah terakhir hanya menambahkan paket yang belum ada. Atur harga dan batas waktu pemesanan lewat admin. Paket tanpa harga dewasa hanya bisa dipesan dalam simulasi lokal. Nonaktifkan `LOCAL_TEST_RATES` sebelum build untuk publik.

Di dashboard Xendit, arahkan Payment Session Completed dan Payment Session Expired ke `https://<domain>/api/webhooks/xendit`. Periksa [panduan sesi pembayaran](https://docs.xendit.co/docs/payment-1) dan [verifikasi webhook](https://docs.xendit.co/docs/handling-webhooks). Simpan kunci di environment server. Jangan gunakan data penumpang sungguhan saat pengujian.

## Alur booking (publik, tanpa login)

1. **`/`** — hero + pencarian (bandara, tanggal, penumpang) + katalog
2. **`/cari/airport-service?airport=DPS&date=...`** — hasil pencarian
3. **`/airport/<slug>`** — detail layanan + panel booking (tanggal, counter
   Adult/Child/Infant, total live). Total **selalu dihitung ulang di server**.
4. **`/booking/<KODE>`** — checkout 3 langkah:
   - **Details**: nama penumpang (sesuai dokumen), flight, kontak
   - **Payment**: halaman pembayaran Xendit
   - **Confirmation**: status + kode booking
5. Server memverifikasi token webhook, ID sesi, referensi, mata uang, dan jumlah pembayaran Xendit → booking jadi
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
lib/payments/         # sesi Xendit (xendit.ts) dan konfirmasi (settle.ts)
lib/catalog.ts        # query produk `use cache` + cacheTag('products')
lib/bookings.ts       # baca booking (request-time, tanpa cache)
lib/admin-data.ts     # query panel admin
lib/auth-guard.ts     # requireAdmin() — cek otoritatif
app/(site)/           # situs publik: home, cari, airport, booking,
                      #   cek-booking, voucher, page/[slug], coming-soon
app/admin/(panel)/    # dashboard, products, bookings, admins (+ actions.ts)
app/api/              # auth, bookings/[code]/payment|status,
                      #   webhooks/xendit, health
prisma/schema.prisma  # AdminUser, Airport, Product, Booking, Passenger, Payment
prisma7.config.ts     # config CLI Prisma 7 (URL datasource + seed)
```

## Catatan

- Prisma **7** (klasik: `schema.prisma` + `@prisma/client`), **bukan** CLI v8
  yang contract-first — abaikan banner upgrade ke 8.
- URL datasource Prisma ada di `prisma7.config.ts` (baca `.env`), bukan di
  schema. Client di-generate ke `lib/generated/prisma` (gitignored).
- Harga disimpan dalam **USD** dan Xendit menagih dalam IDR
  (`USD_TO_IDR_RATE`).
- `.env` jangan di-commit; `.env.example` adalah templat.
