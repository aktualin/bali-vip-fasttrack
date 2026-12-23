# Bali VIP Fasttrack

Aplikasi Next.js 16 (App Router) dengan Prisma 7 (PostgreSQL) dan autentikasi
**khusus admin** berbasis NextAuth.js v5 (Auth.js) memakai Credentials
(email + password).

> Pengunjung publik **tidak perlu login**. Hanya admin yang punya akun dan bisa
> masuk ke `/admin`. Tidak ada role lain selain admin.

## Tech stack

- **Next.js 16.5** (App Router, Turbopack, Cache Components + Partial Prefetching aktif)
- **React 19**, **TypeScript** (strict), **Tailwind CSS v4**
- **Prisma 7** — `prisma-client` generator + driver adapter `@prisma/adapter-pg`
- **PostgreSQL** (lokal, tanpa Docker)
- **NextAuth v5** (`next-auth@beta`) — Credentials provider, JWT session
- **bcryptjs** untuk hash password, **zod** untuk validasi API

## Prasyarat

- Node.js 20+
- PostgreSQL lokal yang berjalan. Setup ini memakai user `postgres` / password
  `postgres` dan database `bali_vip_fast_track`.

Buat database (sekali saja):

```bash
createdb -h localhost -U postgres bali_vip_fast_track
# atau via psql:
psql -h localhost -U postgres -c "CREATE DATABASE bali_vip_fast_track"
```

## Setup

```bash
npm install                 # memasang deps + prisma generate (via postinstall)
cp .env.example .env        # lalu isi DATABASE_URL & AUTH_SECRET
```

Isi `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/bali_vip_fast_track?schema=public"
AUTH_SECRET="<hasil: openssl rand -base64 32>"
AUTH_TRUST_HOST="true"
```

Terapkan migrasi dan seed admin pertama:

```bash
npm run db:migrate          # prisma migrate dev (membuat tabel)
npm run db:seed             # membuat akun admin awal
```

Seed secara default membuat admin:

- **Email:** `admin@bali-vip-fasttrack.test`
- **Password:** `Admin123!`

Override lewat env `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` bila perlu.

Jalankan dev server:

```bash
npm run dev                 # http://localhost:3000
```

Login admin di **http://localhost:3000/admin/login**.

## Scripts

| Script | Perintah | Fungsi |
| --- | --- | --- |
| `npm run dev` | `next dev` | Dev server (Turbopack) |
| `npm run build` | `prisma generate && next build` | Build produksi |
| `npm run start` | `next start` | Serve hasil build |
| `npm run lint` | `eslint` | Lint (flat config) |
| `npm run db:generate` | `prisma generate` | Generate Prisma Client |
| `npm run db:migrate` | `prisma migrate dev` | Buat & terapkan migrasi (dev) |
| `npm run db:deploy` | `prisma migrate deploy` | Terapkan migrasi (produksi) |
| `npm run db:seed` | `prisma db seed` | Jalankan seed admin |
| `npm run db:studio` | `prisma studio` | GUI database |

## Struktur autentikasi

- `auth.config.ts` — konfigurasi NextAuth **edge-safe** (tanpa Prisma/bcrypt);
  dipakai `proxy.ts`. Berisi callback `authorized` yang menjaga rute `/admin/*`.
- `auth.ts` — konfigurasi penuh (Node): Credentials provider yang memverifikasi
  email + password (bcrypt) terhadap tabel `AdminUser`, plus callback `session`.
  Ekspor: `auth`, `signIn`, `signOut`, `handlers`.
- `proxy.ts` — Next.js 16 mengganti `middleware.ts` menjadi `proxy.ts`. Menjaga
  `/admin/*`; `/admin/login` tetap publik (menghindari redirect loop).
- `lib/auth-guard.ts` — `requireAdmin()`: pengecekan otoritatif di Server
  Component (proxy hanya cek optimistik).
- `lib/prisma.ts` — singleton PrismaClient (driver adapter `pg`).

Karena `cacheComponents` aktif, pembacaan sesi (`requireAdmin()`) harus berada di
dalam batas `<Suspense>` — lihat `app/admin/(panel)/page.tsx`.

## Endpoint API

| Method | Route | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/api/health` | publik | Health check (static) |
| GET/POST | `/api/auth/[...nextauth]` | publik | Handler NextAuth (login/logout) |
| GET | `/api/admin/users` | admin | Daftar admin |
| POST | `/api/admin/users` | admin | Buat admin `{ email, password (min 8), name? }` |

Route admin memverifikasi sesi di dalam handler (tidak mengandalkan proxy saja)
dan tidak pernah mengembalikan `passwordHash`.

## Catatan

- Prisma 7 menaruh URL datasource di `prisma7.config.ts` (dibaca dari `.env`),
  bukan di `schema.prisma`. Client di-generate ke `lib/generated/prisma`
  (di-gitignore; dibuat ulang oleh `prisma generate`).
- Jangan commit `.env`. `.env.example` disediakan sebagai templat.
