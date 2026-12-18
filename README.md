# KPI — Full-Stack Next.js 16 Project

Aplikasi full-stack berbasis **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui**, dan **Prisma ORM 8 (PostgreSQL)** dengan arsitektur terstruktur untuk skala produksi.

## Tech Stack

- **Framework:** Next.js 16.5 (App Router, Turbopack, Cache Components)
- **UI & Styling:** React 19, Tailwind CSS v4 (`@tailwindcss/turbopack`), shadcn/ui (`base-nova`, `lucide-react`)
- **Database & ORM:** PostgreSQL (>= 15) + Prisma ORM 8 (`@prisma/orm-postgres`, `pg`)
- **Language:** TypeScript 5 (`strict: true`, `moduleResolution: "bundler"`)
- **Runtime / Package Manager:** Bun (`bun@1.4+`)
- **Linting:** ESLint 10 (`eslint-config-next`)

## Getting Started

1. **Install dependencies:**

   ```bash
   bun install
   ```

2. **Setup environment variables:**

   Salin `.env.example` menjadi `.env` lalu isi `DATABASE_URL` PostgreSQL kamu (minimal PostgreSQL 15):

   ```bash
   cp .env.example .env
   ```

   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/mydb"
   JWT_SECRET="replace-with-at-least-32-chars-random-secret-key"
   JWT_EXPIRES_IN="7d"
   ```

3. **Jalankan migrasi database, seeder awal, & dev server:**

   ```bash
   bun run db:migrate         # Terapkan seluruh migration di migrations/ ke PostgreSQL
   bun run db:seed            # Seed Master Data + 1.110 realisasi KPI Y2 (Agu 2025 - Jul 2026)
   bun dev                    # Jalankan development server di http://localhost:3000
   ```

## Available Scripts

```bash
bun dev                                              # Development server (Turbopack)
bun run build                                        # Production build
bun start                                            # Start production server
bun run lint                                         # ESLint check
bun run contract:emit                                # Regenerate prisma/contract.json & prisma/contract.d.ts
bun run db:migrate:plan -- --name <nama-perubahan>   # Buat paket migration baru di migrations/app/
bun run db:migrate                                   # Terapkan migration pending ke PostgreSQL
bun run db:migrate:status                            # Cek status migration terhadap database
bun run db:migrate:log                               # Lihat riwayat migration yang sudah dijalankan
bun run db:seed                                      # Jalankan seeder lengkap (Master Data + 4 akun + 1.110 realisasi KPI Y2, idempotent)
bun run db:seed:accounts                             # Sinkronkan 4 akun default (1 per role: superadmin, admin, leader, stakeholder)
bun run db:seed:entries                              # Sinkronkan 1.110 realisasi KPI Y2 (Agu 2025 - Jul 2026) secara terpisah
bunx --bun shadcn@latest add <component>             # Tambah komponen shadcn/ui ke components/ui/
```

---

## Folder Structure

```text
kpi/
├── app/                          # App Router — khusus routing, layout, dan HTTP entry points
│   ├── (auth)/                   # Route group auth (tidak menambah segmen URL)
│   │   ├── page.tsx              # / (halaman login)
│   │   └── layout.tsx            # Layout khusus halaman auth (minimal, tanpa sidebar)
│   ├── (dashboard)/              # Route group aplikasi terautentikasi
│   │   ├── dashboard/page.tsx    # /dashboard
│   │   ├── users/page.tsx        # /users (manajemen pengguna & assign multi-role)
│   │   ├── roles/page.tsx        # /roles (manajemen Role & Permission RBAC)
│   │   ├── settings/page.tsx     # /settings
│   │   └── layout.tsx            # Layout dashboard (verifikasi sesi, RBAC sidebar, navbar)
│   ├── api/                      # REST API per-fitur dengan Repository Pattern
│   │   ├── [[...route]]/route.ts # 1 Catch-all Route Handler -> dispatch ke routes.ts
│   │   ├── routes.ts             # 1 FILE PUSAT: gabungkan route dari tiap fitur (...*Routes)
│   │   ├── _http/                # Core HTTP (auth.ts, errors.ts, response.ts, router.ts)
│   │   ├── auth/                 # Fitur Auth JWT (login, logout, me)
│   │   │   ├── routes/auth.routes.ts
│   │   │   ├── controller/auth.controller.ts
│   │   │   ├── service/auth.service.ts
│   │   │   ├── repository/auth.repository.ts
│   │   │   └── payload/auth.payload.ts
│   │   ├── roles/                # Fitur RBAC Roles (CRUD role + sync permissions)
│   │   ├── permissions/          # Fitur RBAC Permissions (daftar permission terkelompok)
│   │   ├── health/
│   │   │   ├── routes/health.routes.ts
│   │   │   └── controller/health.controller.ts
│   │   └── users/                # Contoh fitur API lengkap (pola tiap fitur baru)
│   │       ├── routes/user.routes.ts
│   │       ├── controller/user.controller.ts
│   │       ├── service/user.service.ts
│   │       ├── repository/user.repository.ts
│   │       └── payload/user.payload.ts
│   ├── globals.css               # Global styles, Tailwind CSS v4 & tema CSS variables shadcn/ui
│   ├── layout.tsx                # Root layout
│   ├── page.tsx                  # Homepage (/)
│   ├── loading.tsx               # Global loading UI
│   ├── error.tsx                 # Global error boundary ("use client")
│   └── not-found.tsx             # Halaman 404
│
├── components/                   # Komponen UI lintas route
│   ├── ui/                       # Komponen primitif shadcn/ui (button, card, field, input, label, sidebar, ...)
│   ├── features/                 # Komponen spesifik domain/fitur (modular per fitur)
│   │   ├── auth/
│   │   │   ├── AccessDenied.tsx  # Tampilan 403 bersama untuk halaman terproteksi RBAC
│   │   │   ├── Can.tsx           # Helper UI kondisional berbasis RBAC permission
│   │   │   ├── LoginForm.tsx     # Form login berbasis shadcn login-03
│   │   ├── roles/
│   │   │   ├── RolesWorkspace.tsx    # Orkestrator halaman /roles
│   │   │   ├── RoleListNav.tsx       # Panel daftar role (split-pane kiri)
│   │   │   ├── PermissionMatrix.tsx  # Matriks permission + Switch (split-pane kanan)
│   │   │   └── CreateRoleDialog.tsx  # Modal buat role baru
│   │   └── users/
│   │       ├── UsersWorkspace.tsx    # Orkestrator halaman /users
│   │       ├── UsersTable.tsx        # Tabel user + filter pencarian & role
│   │       ├── RoleCheckboxList.tsx  # Multi-select role bersama (Checkbox)
│   │       ├── CreateUserDialog.tsx  # Modal tambah user baru
│   │       └── EditUserDialog.tsx    # Modal edit profil, status & role user
│   └── layouts/                  # Komponen layout bersama
│       ├── AppSidebar.tsx        # Sidebar utama dashboard berbasis shadcn/ui Sidebar
│       ├── ModeToggle.tsx        # Switcher Light / Dark / System (next-themes)
│       └── ThemeProvider.tsx     # Wrapper next-themes ThemeProvider
│
├── lib/                          # Inti aplikasi (server logic, DB, validasi, utilitas)
│   ├── actions/                  # Server Actions ("use server"), dipisah per domain
│   │   └── helpers.ts            # Shared ActionResult & validasi Zod (tanpa "use server")
│   ├── api/                      # API client wrapper (untuk panggilan dari Client Component)
│   ├── db/                       # Layer database
│   │   ├── prisma.ts             # Singleton Prisma 8 Postgres client (HMR-safe)
│   │   └── queries/              # Reusable DB query functions / Data Access Layer
│   │       └── users.ts          # Contoh query Prisma 8 dengan React cache()
│   ├── auth/                     # Konfigurasi autentikasi & helper sesi
│   ├── validations/              # Schema validasi Zod v4
│   │   └── auth.ts               # Contoh schema login & register
│   ├── env.ts                    # Validasi environment variables (Zod)
│   └── utils.ts                  # Helper `cn` untuk shadcn/ui & utilitas umum
│
├── prisma/                       # Prisma ORM 8 Data Contract (PostgreSQL)
│   ├── contract.prisma           # Definisi model/tabel (User, Role, Unit, Period, ScoringScheme, KpiDefinition, KpiEntry, AuditLog)
│   ├── contract.json             # Compiled contract (generated, commit ke git)
│   ├── contract.d.ts             # TypeScript types (generated, commit ke git)
│   └── seed.ts                   # Seeder Master Data idempotent (`bun run db:seed`)
├── migrations/                   # Riwayat & paket migration Prisma ORM 8 (commit ke git)
│   ├── app/                      # Paket migration per perubahan skema & refs/db.json
│   └── snapshots/                # Snapshot contract per hash revisi
│
├── hooks/                        # Custom React hooks (client-side)
│   └── use-mobile.ts             # Deteksi viewport mobile (dibutuhkan shadcn Sidebar)
├── stores/                       # Client-side UI state (Zustand / Jotai) — BUKAN server state
├── types/                        # Global TypeScript type definitions
│   └── index.ts
│
├── agents/                       # Integrasi AI & LLM (opsional, siap pakai)
│   ├── prompts/                  # System prompts & template ter-versi
│   ├── tools/                    # Definisi tool/function calling
│   └── workflows/                # Multi-step AI workflows
│
├── public/                       # Static assets
│   ├── images/
│   └── fonts/                    # Self-hosted fonts (Poppins untuk UI/heading & Geist Mono untuk mono/angka via next/font/local)
│
├── proxy.ts                      # Request proxy (pengganti middleware.ts di Next.js 16)
├── prisma.config.ts              # Konfigurasi CLI Prisma 8 (contract path & DATABASE_URL)
├── components.json               # Konfigurasi shadcn/ui (Tailwind v4, aliases)
├── next.config.ts                # Konfigurasi Next.js (cacheComponents, partialPrefetching)
├── tsconfig.json                 # Konfigurasi TypeScript (alias @/* -> ./*)
├── eslint.config.mjs             # Konfigurasi ESLint
├── AGENTS.md                     # Aturan & guardrails untuk AI coding agent
└── .env.example                  # Template environment variables
```

---

## Arsitektur & Konvensi

### 1. Aturan Arah Dependency
Jaga alur import tetap satu arah agar batas server/client dan arsitektur tetap bersih:

```text
app/  ──▶  components/  ──▶  lib/  ──▶  prisma/
 │                            ▲
 ├──▶ app/api/routes.ts ──▶ <fitur>/routes/ ──▶ <fitur>/controller/ ──▶ <fitur>/service/ ──▶ <fitur>/repository/ ──┘
 │                                                  │                       │                     │
 │                                                  └───────────────────────┴─────────────────────┴──▶ <fitur>/payload/
 │
agents/ ────────────────────────────────────────────────────────────────────────────────────────────────────────────▶ lib/
```

- **`app/`**: Tipis dan fokus pada orkestrasi route (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `route.ts`). Jangan menaruh query DB mentah atau bisnis logic berat langsung di `page.tsx`.
- **Colocation**: File yang hanya dipakai satu route boleh ditaruh di private folder berawalan underscore, misal `app/(dashboard)/dashboard/_components/`.
- **`components/ui/`**: Dikelola oleh shadcn/ui CLI (`bunx shadcn@latest add ...`).
- **`components/features/`**: Komponen sadar domain, dikelompokkan per fitur.
- **`lib/`**: Inti aplikasi — **tidak boleh** meng-import dari `components/` atau `app/`.
- **`hooks/` & `stores/`**: Khusus client-side (membutuhkan konteks `"use client"`).

### 2. Workflow Prisma ORM 8 & Migration (PostgreSQL)
Prisma 8 menggunakan **contract-based workflow** (`prisma/contract.prisma` + `prisma.config.ts`) dan **tidak lagi memakai** `prisma generate` maupun `prisma migrate dev`.

#### SOP Wajib Setiap Kali Mengubah Schema Database
Ikuti urutan berikut persis agar riwayat migration tetap rapi dan aman untuk staging/production:

1. **Edit** model/kolom/index di `prisma/contract.prisma`.
2. **Emit contract** untuk memperbarui `prisma/contract.json` dan `prisma/contract.d.ts`:
   ```bash
   bun run contract:emit
   ```
3. **Buat paket migration baru** di `migrations/app/` (ganti `tambah-kolom-xxx` dengan deskripsi singkat perubahan):
   ```bash
   bun run db:migrate:plan -- --name tambah-kolom-xxx
   ```
   > Jika ada operasi rename/hapus kolom atau tabel yang berpotensi menghilangkan data, Prisma 8 akan meminta konfirmasi eksplisit via flag `--rename`, `--backfill`, atau `--delete`.
4. **Terapkan migration ke PostgreSQL**:
   ```bash
   bun run db:migrate
   ```
5. **Cek status & integritas migration** (opsional tapi disarankan):
   ```bash
   bun run db:migrate:status
   bunx prisma migration check
   ```
6. **Commit ke Git seluruh file berikut sekaligus**:
   - `prisma/contract.prisma`
   - `prisma/contract.json`
   - `prisma/contract.d.ts`
   - Folder `migrations/`

#### Deploy / Setup di Server atau Database Kosong Baru
```bash
bun install
bun run db:migrate   # Membangun seluruh tabel, constraint, index, & foreign key dari migrations/
bun run db:seed      # Mengisi Master Data awal (idempotent)
```

#### Penggunaan Client Database di Kode
Selalu import singleton `db` dari `@/lib/db/prisma` di dalam repository/query layer:

```ts
import { db } from "@/lib/db/prisma";

const user = await db.orm.public.User
  .where({ email: "alice@example.com" })
  .first();
```

> **Catatan:** Jangan instansiasi `postgres(...)` secara langsung di tiap file. Selalu gunakan singleton `@/lib/db/prisma` agar connection pool PostgreSQL tidak bocor saat Hot Module Replacement di mode development. Jangan gunakan `prisma db update` untuk perubahan yang ingin masuk Git tanpa membuat migration lewat `bun run db:migrate:plan`.

### 3. Workflow shadcn/ui (Tailwind CSS v4)
- Konfigurasi ada di `components.json` (preset `base-nova`, icon `lucide`, CSS variables di `app/globals.css`).
- Komponen dasar yang sudah terpasang: `button`, `card`, `dropdown-menu`, `field`, `input`, `label`, `sidebar`, `sheet`, `tooltip`, `separator`, `skeleton`, `toast` (plus block `login-03` di `components/features/auth/LoginForm.tsx`).
- Dark mode menggunakan `next-themes` (`ThemeProvider` di `app/layout.tsx` dengan `attribute="class"`, dan `ModeToggle` di header `app/(dashboard)/layout.tsx`).
- Sidebar dashboard sudah diimplementasikan di `components/layouts/AppSidebar.tsx` dan dipasang pada `app/(dashboard)/layout.tsx` (dengan `TooltipProvider` dan `Toaster` di `app/layout.tsx`).
- Untuk menambah komponen baru:

```bash
bunx --bun shadcn@latest add dialog table badge form
```

### 4. Server Components vs Client Components
- Semua komponen di App Router adalah **Server Component secara default**.
- Tambahkan `"use client"` **hanya** pada komponen yang membutuhkan state (`useState`, `useEffect`, `useActionState`), event handler (`onClick`, `onChange`), atau browser API (`window`, `localStorage`).
- **Push `"use client"` ke leaf components:** biarkan layout, page, dan wrapper tetap Server Component; jadikan hanya form, filter, modal, atau chart interaktif sebagai Client Component.

### 5. Server Actions vs Route Handlers (`app/api/`)
- **Server Actions (`lib/actions/<domain>.ts`)**:
  - Gunakan untuk mutasi data dari UI aplikasi sendiri (form submit, CRUD).
  - Awali file dengan `"use server"`.
  - Selalu lakukan: **cek autentikasi & otorisasi** → **validasi input (Zod)** → **mutasi via `db`** → **invalidasi cache (`revalidatePath` / `revalidateTag` / `updateTag`)**.
  - Kembalikan hanya data minimal yang dibutuhkan UI (jangan kembalikan raw DB record sensitif).
- **Route Handlers (`app/api/`):**
  - Seluruh REST API menggunakan **Repository Pattern per fitur** di `app/api/<nama-fitur>/` dan **1 file route pusat** di `app/api/routes.ts` (dijalankan oleh `app/api/[[...route]]/route.ts`).
  - Alur membuat fitur API baru (misal `kpi`):
    1. Buat folder `app/api/kpi/` dengan subfolder:
       - `payload/kpi.payload.ts` (Zod v4 schema + DTO)
       - `repository/kpi.repository.ts` (query Prisma 8)
       - `service/kpi.service.ts` (business logic & `AppError`)
       - `controller/kpi.controller.ts` (parse request → panggil service → `ok()`/`created()`)
       - `routes/kpi.routes.ts` (daftar endpoint fitur `kpi` → `kpiController`)
    2. Cukup panggil & spread `...kpiRoutes` di `app/api/routes.ts` (jangan buat `route.ts` baru di dalam folder fitur).

### 6. Data Fetching & Caching di Next.js 16
- Project ini mengaktifkan `cacheComponents: true` dan `partialPrefetching: true` di `next.config.ts`.
- **Caching bersifat opt-in**: gunakan `"use cache"` pada fungsi/komponen yang memang ingin di-cache, dan hindari route segment config lama yang sudah dihapus saat `cacheComponents` aktif (seperti `export const dynamic = "force-dynamic"`).
- Akses `params`, `searchParams`, `cookies()`, dan `headers()` wajib `async` (`await params`, `await cookies()`).
- Bungkus query database di `lib/db/queries/` dan gunakan `React.cache()` untuk deduplikasi query dalam satu request.

### 7. Request Proxy (`proxy.ts`)
- Di Next.js 16, `middleware.ts` digantikan oleh `proxy.ts` (dengan export fungsi `proxy`).
- Gunakan hanya untuk operasi ringan (redirect, rewrite, header, cek cookie optimistik) — **bukan** untuk query DB atau validasi sesi penuh.

### 8. Environment Variables & Keamanan
- Variabel dengan prefix `NEXT_PUBLIC_` akan ikut masuk ke client bundle.
- Rahasia seperti `DATABASE_URL` dan API key **tidak boleh** memakai prefix `NEXT_PUBLIC_`, disimpan di `.env` / `.env.local` (gitignored), dan nama key-nya didokumentasikan di `.env.example`.

---

## Hal yang Perlu Dihindari

- **Jangan** membuat folder `pages/` — gunakan App Router (`app/`) sepenuhnya.
- **Jangan** menaruh semua komponen flat di `components/` — kelompokkan ke `ui/`, `features/`, atau `layouts/`.
- **Jangan** menaruh query DB langsung di `page.tsx` — ekstrak ke `lib/db/queries/`.
- **Jangan** menyimpan server state di Zustand/Jotai (`stores/`) — gunakan `stores/` hanya untuk client UI state.
- **Jangan** memakai `middleware.ts` — gunakan `proxy.ts`.
- **Jangan** mengedit `prisma/contract.json` atau `prisma/contract.d.ts` secara manual — edit `prisma/contract.prisma` lalu jalankan `bun run contract:emit`.
