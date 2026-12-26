# Bali VIP Fasttrack

Marketplace layanan VIP bandara (fast track, meet & greet, lounge), sewa mobil, dan paket tur — dibangun dengan Next.js 16 (App Router), Prisma 7 + PostgreSQL, dan
NextAuth v5 **khusus admin**. Alur pengunjung: cari layanan → detail produk →
booking (tanpa login) → bayar via Xendit → terima voucher → cek status
booking. Pengunjung publik **tidak pernah login**; hanya admin yang punya akun.

## Tech stack

- **Next.js 16.5** — App Router, Turbopack, Cache Components + Partial Prefetching
- **React 19**, **TypeScript** strict, **Tailwind CSS v4**
- **Prisma 7** — generator `prisma-client` + driver adapter `@prisma/adapter-pg`
- **Supabase PostgreSQL**
- **NextAuth v5** — Credentials (email + password bcrypt), JWT session, admin-only
- **Xendit Payment Sessions** — pembayaran dalam IDR dengan kurs terkini (`lib/fx.ts`)
- **Add-on dinamis per layanan** — ekstra berharga (per booking / per penumpang) dikelola dari admin, dihitung ulang di server, dan di-snapshot ke booking
- **zod** — validasi di semua boundary (action, API, webhook)

## Prasyarat

- Node.js 20+
- Akses Supabase melalui `.env` proyek. Gunakan konfigurasi proyek yang sama untuk workspace terpisah.

## Setup

```bash
npm install
npm run db:status
npm run dev
```

Gunakan `npm run db:deploy` untuk menerapkan migrasi yang sudah ditinjau. Hindari full seed atau reset pada database bersama. Jalankan `npm run test:arrival` untuk integrasi Supabase dalam transaksi yang dibatalkan otomatis.

Jika `prisma/schema.prisma` berubah saat server aktif, hentikan server lalu jalankan kembali `npm run dev` agar Prisma Client dibuat ulang dan dimuat dari skema terbaru.

### Environment (.env)

| Variabel | Keterangan |
| --- | --- |
| `DATABASE_URL` | Supabase transaction pooler untuk aplikasi (6543) |
| `DIRECT_URL` | Supabase session pooler untuk migrasi (5432) |
| `WHATSAPP_NUMBER` | Nomor WhatsApp dukungan situs, lengkap dengan kode negara. Dipakai di instruksi/voucher Arrival bila tidak ada nomor khusus. |
| `ARRIVAL_SUPPORT_WHATSAPP` | Nomor khusus bantuan kedatangan (opsional, dengan kode negara). Menggantikan `WHATSAPP_NUMBER` di Arrival. Jika keduanya tidak valid, pelanggan diarahkan ke help center (`/page/faq`). Kontak Tondest tidak dipakai — dokumen Tondest hanya acuan. |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `XENDIT_SECRET_KEY_TOKEN` | Kunci rahasia server dari akun Xendit. Mulai dengan kunci test `xnd_development_`. |
| `XENDIT_WEBHOOK_VERIFY_TOKEN` | Token verifikasi webhook dari akun Xendit yang sama |
| `PAYPAL_MODE` | Gunakan `sandbox` untuk pengujian dan `live` dengan kredensial produksi |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET_KEY` | Kredensial aplikasi PayPal sesuai mode |
| `PAYPAL_WEBHOOK_ID` | ID webhook PayPal untuk `/api/webhooks/paypal` |
| `APP_URL` | Origin HTTPS publik untuk kembali ke halaman booking |
| `USD_TO_IDR_RATE` | Cadangan konversi USD→IDR bila API kurs publik tak terjangkau. Normalnya kurs diambil realtime (open.er-api.com → frankfurter.dev) via `lib/fx.ts`; gateway tetap menagih integer IDR |

Harga dan batas waktu mengikuti Supabase dan diatur dinamis lewat admin (keputusan owner 2026-12-26). Paket Arrival dengan harga dewasa nol/negatif atau harga anak/bayi kosong tidak dapat dipesan sampai admin menetapkan tarif — ini fail-safe, bukan bug.

Di dashboard Xendit, arahkan Payment Session Completed dan Payment Session Expired ke `https://<domain>/api/webhooks/xendit`. Periksa [panduan sesi pembayaran](https://docs.xendit.co/docs/payment-1) dan [verifikasi webhook](https://docs.xendit.co/docs/handling-webhooks). Simpan kunci di environment server. Jangan gunakan data penumpang sungguhan saat pengujian.

## Alur booking (publik, tanpa login)

1. **`/`** — hero + pencarian (bandara, tanggal, penumpang) + katalog
2. **`/cari/airport-service?airport=DPS&date=...`** — hasil pencarian
3. Pilih produk lewat `/airport/<slug>`, `/car-rental/<slug>`, `/tour-package/<slug>`, atau `/activity/<slug>`.
   Tentukan tanggal, waktu, jumlah tamu, dan add-on opsional. Tarif dasar contoh
   sewa mobil berlaku untuk satu mobil. Layanan bandara, tur, dan aktivitas
   memakai tarif per penumpang. Antar-jemput sebagai add-on masuk ke pesanan
   produk yang dipilih. Sewa mobil terpisah memiliki halaman dan pesanan sendiri.
4. Di `/booking/<KODE>` pengunjung mengikuti empat tahap.
   - **Additional Service** menampilkan add-on opsional jika tersedia. Server menghitung ulang total.
   - **Booking Form** meminta nama tamu, kontak, dan data penerbangan untuk layanan bandara atau alamat penjemputan untuk sewa mobil dan tur.
   - **Payment** membuka pembayaran kartu melalui Xendit (IDR) atau PayPal (USD).
   - **Result** menampilkan status dan kode booking.
5. Server memverifikasi pembayaran Xendit melalui webhook dan menyelesaikan pesanan PayPal melalui rute kembali atau webhook. Pesanan yang berhasil dibayar berstatus `PAYMENT_PAID`.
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
| `npm run dev` / `npm run build` | Jalankan `prisma generate` sebelum memulai server dev atau build produksi |
| `npm start` / `npm run lint` | Jalankan server produksi / ESLint |
| `npm test` | Unit test harga, validasi, pilihan add-on, batas waktu, bukti pembayaran dan panduan voucher |
| `npm run test:arrival` | Uji integrasi booking dan checkout dengan Supabase dari `.env`. Respons Xendit dan PayPal disimulasikan. Tes membatalkan transaksi dan memeriksa bahwa booking uji tidak tersimpan. |
| `npm run db:status` | Periksa migrasi Supabase |
| `npm run db:migrate` | Alias untuk `db:deploy` |
| `npm run db:deploy` | `prisma migrate deploy` (produksi) |
| `npm run db:addons` | Tambah contoh sewa mobil, tur, dan add-on dengan harga aktif |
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

## Add-on saat checkout

Untuk database yang sudah berisi produk, jalankan `npm run db:deploy` dan
`npm run db:generate`. Bila membutuhkan katalog contoh, `npm run db:addons`
menambahkan produk dan layanan dengan **harga contoh aktif** tanpa menjalankan
seed admin atau booking. Periksa harga sebelum membuka penjualan.

Atur harga, grup, dan batas jumlah di **Admin → Products → Edit → Add-ons**.
Setiap grup berlaku untuk satu produk. Mode `SINGLE` membatasi pilihan ke satu
jenis layanan dalam grup. Mode `MULTIPLE` mengizinkan beberapa jenis sekaligus.
Memilih jumlah nol menghapus layanan dari pesanan. Tabel `booking_addons`
menyimpan grup, nama, jumlah unit tertagih, jenis harga, dan harga satuan saat
checkout agar perubahan katalog tidak memengaruhi riwayat pesanan.

Panel pemesanan di halaman produk hanya memilih tanggal & penumpang — add-on
dipilih di langkah pertama checkout ("Additional Service"), yang mengirim
`addons` berupa daftar `{addonId, quantity}`. Server memeriksa pilihan terhadap
add-on aktif milik produk dan menghitung dalam sen USD.
Untuk `PER_BOOKING`, jumlah unit sama dengan jumlah pilihan. Untuk `PER_PERSON`,
server mengalikan jumlah pilihan dengan total dewasa, anak, dan bayi. Misalnya,
jumlah 2 untuk 3 orang menghasilkan 6 unit di `BookingAddon.quantity`. Voucher,
admin, dan pembayaran menggunakan unit tersebut tanpa mengalikannya lagi.

Untuk membuat layanan berkelompok melalui skrip, buat baris `AddonGroup` dahulu
dengan pasangan `productId` dan `name` yang sesuai. Form admin melakukannya
otomatis. Contoh ada di `prisma/addon-catalog.ts`.
