# PRD — NSOC PULSE (KPI, SLA & People Coaching Control Center)

> **Dokumen Sumber Kebenaran Produk (Single Source of Truth)**  
> Versi: `2.3` · Terakhir diperbarui: `2026-12-22`  
> Notion Project Home: https://app.notion.com/p/439b89b80ab781aa8debffdaaa1a672a?pvs=204  
> Target: Referensi permanen untuk tim produk, developer, dan AI coding agent agar tidak perlu memindai ulang seluruh codebase pada setiap sesi.

---

## 1. Ringkasan Produk

**NSOC PULSE** adalah aplikasi web internal untuk pemantauan kinerja **KPI & SLA NSOC Service Delivery** (L1, L2, dan Supporting) sekaligus modul **Pembinaan SDM (People Coaching)** berformat BOLEN yang terhubung langsung ke pencapaian KPI.

- **Root Route (`/`)**: Halaman Login (bukan landing page publik). Setelah login, pengguna diarahkan ke `/dashboard`.
- **Sumber Data**: 100% live **PostgreSQL** via **Prisma ORM 8** (zero mock data).
- **Periode Pelaporan**: **Bulanan saja (Monthly-only)** — tanpa mode Weekly.
- **Template Multi-Tahun**: Master KPI, Master Scoring, dan Unit bersifat permanen dan otomatis terpakai untuk semua periode (`Agustus 2025` s/d `Desember 2028` dan tahun-tahun berikutnya).

---

## 2. Arsitektur & Stack Teknis

- **Runtime & Package Manager**: **Bun** (`bun run`, `bunx --bun`, `bun add`).
- **Framework**: Next.js `16.5.x` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React `19.x`, TypeScript `5.x` (`strict: true`).
- **Styling & UI**: Tailwind CSS v4 (`app/globals.css`), shadcn/ui (`base-nova` / `@base-ui/react` dengan prop `render`, **tanpa** `asChild`), `lucide-react`, Recharts (lazy-loaded via `next/dynamic`), `next-themes` (dark/light mode).
- **Typography & Brand**: Self-hosted `Poppins` (`--font-sans`) + `Geist Mono` (`--font-mono`) di `public/fonts/`; logo resmi NSOC di `public/images/nsoc.png` & `public/images/nsoc-light.png`.
- **Database & Migration**: PostgreSQL + Prisma ORM 8 (`@prisma/orm-postgres`).
  - SOP perubahan skema: Edit `prisma/contract.prisma` -> `bun run contract:emit` -> `bun run db:migrate:plan -- --name <nama>` -> `bun run db:migrate`.
- **Caching, Real-Time & Keamanan API**: Next.js 16 `"use cache"` + `cacheLife("minutes")` + `cacheTag(...)` di `lib/cache/tags.ts`, `lib/db/queries/master-cache.ts`, dan `lib/auth/rbac.ts`, dengan invalidasi `revalidateTag(tag, { expire: 0 })` di setiap mutation service yang otomatis menyiarkan **Server-Sent Events (SSE)** melalui `/api/events` (`lib/realtime/events.ts`, `hooks/use-realtime-sync.ts`) untuk sinkronisasi live lintas tab/akun & dorongan notifikasi privat per pengguna (`NotificationBell` + toast). Dilindungi sliding-window rate limiter (`lib/rate-limit.ts` & `app/api/_http/rate-limit.ts`), HTTP security headers (`next.config.ts`), dan PostgreSQL health check (`/api/health`).
- **REST API Pattern**: Single catch-all `app/api/[[...route]]/route.ts` -> `app/api/routes.ts` -> `app/api/<feature>/{routes,controller,service,repository,payload}/`.

---

## 3. Struktur Organisasi & Master Data Resmi (Sheet Excel Y2)

Seluruh master data **dan** realisasi bulanan resmi periode Y2 di-seed secara idempoten melalui `prisma/seed.ts`, `prisma/seed-y2-data.ts`, `prisma/seed-y2-entries-data.ts`, dan `prisma/seed-y2-entries-lib.ts` (mengacu 100% pada sheet `Y2 (Agustus 2025 - July 2026)` — **1.110 entri `KpiEntry`** terverifikasi untuk seluruh unit standar Agu 2025–Jul 2026 dan unit FBB Mei–Jul 2026; dapat dijalankan ulang terpisah via `bun run db:seed:entries`). Tabel `Personnel` dan `CoachingCase` sengaja dibiarkan kosong saat seed agar diisi data SDM riil.

### 3.1 Grup Unit (5 Grup)
| Kode | Nama | Masuk Total Skor NSOC (`inTotalScore`) |
|---|---|---|
| `NSIM` | NSIM | Ya (`true`) |
| `MENE` | MENE | Ya (`true`) |
| `FBB` | FBB | Ya (`true`) |
| `SERVICE_SUPPORT` | Service Support & General | Tidak (`false`) |
| `AUTOMATION` | Automation | Tidak (`false`) |

### 3.2 Unit Operasional (17 Unit · 120 Master KPI · Total Bobot 186)
- **Level L1 (4 Unit)**:
  - `L1_NIM` (NSIM, 6 KPI, bobot 17)
  - `L1_SIM` (NSIM, 6 KPI, bobot 21)
  - `L1_NCM_SPM` (NSIM, 8 KPI, bobot 25)
  - `L1_FBB` (FBB, 11 KPI, bobot 29)
- **Level L2 (8 Unit)**:
  - `L2_NIM` (NSIM, 14 KPI, bobot 14)
  - `L2_NPM` (NSIM, 2 KPI, bobot 2)
  - `L2_SIM` (NSIM, 16 KPI, bobot 16)
  - `L2_NCM_SPM` (NSIM, 5 KPI, bobot 5)
  - `L2_NOIM` (NSIM, 9 KPI, bobot 9)
  - `L2_IREG` (MENE, 8 KPI, bobot 5.5)
  - `L2_RANOP` (MENE, 5 KPI, bobot 2.5)
  - `L2_FBB` (FBB, 15 KPI, bobot 22)
- **Supporting (5 Unit)**:
  - `L1_SERVICE_SUPPORT` (5 KPI, bobot 5), `L1_GENERAL` (1 KPI, bobot 3), `L2_GENERAL` (1 KPI, bobot 1)
  - `L1_AUTOMATION` (4 KPI, bobot 5), `L2_AUTOMATION` (4 KPI, bobot 4)

### 3.3 Periode Bulanan
- Seeded otomatis: **41 periode** (`Agustus – Desember 2025` + penuh 12 bulan **2026**, **2027**, **2028**), semua berstatus `OPEN`.
- Status periode: `OPEN` (bisa diisi/edit), `LOCKED` (terkunci untuk verifikasi), `CLOSED` (arsip final).
- Histori bulan lama dilindungi lewat snapshot (`weightSnapshot`, `scoringSnapshot`) di `KpiEntry`.

---

## 4. Rumus Penilaian & Agregasi (`lib/kpi/scoring.ts`)

1. **Skor Per KPI**:
   - `earnedScore = round(weight * scoreRatio, 2)` berdasarkan **28 Skema Master Scoring** (batas numerik tanpa celah / gap-free).
   - **Parser Aktual Cerdas (`parseNumericActual`)**: mendukung format `H:MM:SS` & `MM:SS` (`0:08:55`, `08:53 Minutes`, `14:26 hour`), durasi majemuk (`3 Hour 12 min 41 Sec`, `35 Minutes` otomatis dikonversi ke jam pada KPI `DURATION_HR`), koma desimal Indonesia (`9,74`, `96,30%`), typo titik ganda (`6..06`), pertidaksamaan (`<2 hari`), rasio desimal Excel (`0.97` -> `97%`), dan variasi teks compliance (`On Time Deliver`, `Deliver Tgl 8`, `Late >2`, `Belum ada dashboard`, `24x7`).
2. **Pencapaian Unit (Bulanan)**:
   - `weightedScore = min(100, (SUM(earnedScore) / SUM(weightSnapshot)) * 100)`
3. **Rata-Rata Grup (`NSIM`, `MENE`, `FBB`) & Level (`L1`, `L2`)**:
   - Hanya merata-ratakan unit yang memiliki isian (`filledKpis > 0`) — sama dengan `AVERAGE` Excel agar unit kosong tidak menarik skor turun ke 0%.
4. **Indeks Total NSOC**:
   - Rata-rata `averageScore` dari grup dengan `inTotalScore = true` dan `filledKpis > 0`.
   - Grup `inTotalScore = false` (`SERVICE_SUPPORT`, `AUTOMATION`) dihitung terpisah sebagai `supportingScore`.

---

## 5. Role, Hak Akses (RBAC) & Menu Sidebar

Terdapat **31 permissions** dan **4 system roles** (`lib/auth/permissions.ts`):

| Role (`code`) | Cakupan Data | Permission Utama | Menu Sidebar yang Tampil |
|---|---|---|---|
| **Super Admin** (`superadmin`) | Semua unit & seluruh sistem | Semua 31 permission | Semua menu |
| **Admin** (`admin`) | Semua unit | Users (read/create/update), Roles (read), Units (read/manage), Periods (read/manage), Master KPI & Scoring (read/manage), KPI Entry (read/create/update/check/delete), Audit Log (read), Reports (read/export), Settings (read/update), Personnel & Coaching (read/manage/create/nc_create/approve/commit) | Semua menu (tanpa hapus user & kelola role) |
| **Leader** (`leader`) | Hanya unit yang ditetapkan (`allowedUnitIds`) | KPI Entry (read/create/update), Personnel (read/manage), Coaching (read/create/nc_create/commit) | Ringkasan Eksekutif, KPI Scorecard L1/L2 (sesuai level unitnya), Trend & Heatmap, Input KPI, Pembinaan SDM, Pengaturan |
| **Stakeholder** (`stakeholder`) | Semua unit (`hasAllUnitsAccess`) | `reports:read`, `personnel:read`, `coaching:read` (read-only) | Ringkasan Eksekutif, Wallboard, KPI Scorecard L1, KPI Scorecard L2, Trend & Heatmap, Pembinaan SDM, Pengaturan (tanpa export/input/ubah) |

- **Kredensial Seed Default (4 akun, 1 per role)**: `superadmin@kpi.local` (`superadmin`), `admin@kpi.local` (`admin`), `leader@kpi.local` (`leader`, default unit `L1_NIM`, grup/unit dapat diatur oleh Admin di `/users`), dan `stakeholder@kpi.local` (`stakeholder`) dengan password dari `SEED_ACCOUNT_PASSWORD` / `SEED_SUPERADMIN_PASSWORD` di `.env` (fallback `ChangeMe123!`).

---

## 6. Modul Fitur & Route Aplikasi (19 Route)

1. **`/`** — Login (Email/Username + Password, JWT HS256 cookie `httpOnly`).
2. **`/dashboard`** — Ringkasan Eksekutif (4 Hero/Summary cards, Tren Indeks KPI, Komposisi Status KPI, Watchlist + KPI Detail Drawer, Kinerja Departemen & Unit, Tabel Rincian Unit dengan Search + Dropdown Filter Grup, pemilih **Tahun -> Bulan/Setahun** + Date Range Picker, **Export CSV**, dan **Wallboard Mode** khusus pemilik izin `reports:read`).
3. **`/performance/l1` & `/performance/l2`** — KPI Scorecard Bulanan L1/L2 (multi-tahun via `?year=YYYY`, sparkline tren, export CSV, cetak, KPI drawer).
4. **`/performance/trends`** — Trend & Heatmap Bulanan (multi-tahun, grafik tren per departemen, heatmap 12 bulan, badge cakupan *Semua Unit* untuk Admin/Super Admin/Stakeholder atau *Unit Saya* untuk Leader).
5. **`/kpi/entries`** — Input & Verifikasi KPI Bulanan (pemilih **Tahun -> Bulan -> Unit**, 4 kartu ringkasan, auto-hitung skor dari Master Scoring saat mengetik/memilih aktual, submit & verifikasi/revisi oleh Admin).
6. **`/kpi/master`** — Master KPI (CRUD 120+ KPI, tautan ke Master Scoring, import CSV/Excel, pagination).
7. **`/kpi/scoring`** — Master Scoring (CRUD 28+ skema & tier, simulator perhitungan live).
8. **`/coaching`** — **Pembinaan SDM (format BOLEN)**:
   - **Data Anggota**: CRUD anggota (`NIK`, Nama, Jabatan, Unit, NIK TL, NIK Supervisor), Download Template CSV & Import CSV massal, pagination.
   - **Dashboard SDM**: 4 kartu ringkasan + metrik workflow, tabel **Keterkaitan KPI ↔ SDM**, daftar sanksi aktif, grafik **Tren Pembinaan vs Indeks KPI**.
   - **Temuan Eksternal (NC)**: input temuan `NCxxxx`, validasi TL atau kembalikan (*Recon*).
   - **Persetujuan**: seluruh usulan pembinaan dari Leader (`Coaching`, `CFS`, `Konseling`, `BATL`, `SP1`, `SP2`, `SP3`) masuk antrean `WAIT_APPROVAL` untuk ditinjau (`Setujui` / `Recon`) oleh **Admin atau Super Admin**, dilengkapi badge jumlah antrean langsung di menu sidebar **Pembinaan SDM** & banner aksi di Dashboard SDM.
   - **History Pembinaan**: filter Jenis/Status, indikator **Efektivitas** (*KPI Membaik* / *Belum Membaik* / *Menunggu Periode Berikut*), Export CSV.
   - **Pembinaan Saya**: status sanksi aktif, tanggal pemutihan, form isi komitmen.
   - **Kode Kategori (`401`–`411` + masa pemutihan 3/6 bulan)** & **Matriks Hak Akses**.
9. **`/units`**, **`/periods`**, **`/audit-logs`** (server-side PostgreSQL pagination, filter Tahun -> Bulan & **Export CSV**), **`/users`** (termasuk field `NIK`), **`/roles`**, **`/settings`** (tema, info sesi, dan **Ganti Password Mandiri** untuk seluruh akun terautentikasi via `POST /api/auth/change-password`).
10. **Notifikasi Real-Time & Live Sync (`/api/events` + `/api/notifications`)**: Lonceng notifikasi (`NotificationBell`) di topbar dengan badge unread, popup filter *Semua / Belum dibaca*, *Tandai semua dibaca*, klik navigasi langsung ke halaman/tab tujuan (mis. `/coaching?tab=appr`), serta toast popup real-time saat ada pengajuan/persetujuan pembinaan, kirim/verifikasi KPI, atau perubahan status periode.

---

## 7. Skema Database Inti (`prisma/contract.prisma`)

- **Auth & RBAC**: `User` (termasuk `nik`), `Role`, `Permission`, `UserRole`, `RolePermission`.
- **Organisasi & Periode**: `UnitGroup`, `Unit`, `Period`.
- **KPI & Scoring**: `ScoringScheme`, `ScoringTier`, `KpiDefinition`, `KpiEntry`.
- **Pembinaan SDM**: `Personnel`, `CoachingCase`.
- **Audit & Notifikasi**: `AuditLog` (append-only dengan composite index untuk pagination cepat), `Notification` (riwayat notifikasi persisten per pengguna dengan status baca & push SSE real-time).

---

## 8. Standar UX & Desain NSOC PULSE

- **Pemilih Periode**: Selalu pecah menjadi **Pilih Tahun -> Pilih Bulan** (maks. 12 item per tahun) — jangan pernah membuat dropdown datar lintas tahun.
- **Filter Tabel**: Search input sejajar dengan Dropdown Filter (`<Select>` dengan ikon `Filter`) — hindari bar pill panjang untuk daftar kategori banyak.
- **Ukuran Kontrol & Tombol**: Tinggi konsisten `h-10 rounded-[10px]`, tombol utama memakai `pulse-btn-primary`, tombol sekunder `variant="outline"`, aksi baris tabel memakai dropdown `MoreHorizontal` atau tombol kompak `h-8 rounded-[8px]`.
- **Pagination**: Semua tabel utama menggunakan `usePagination` + `TablePagination` (default 10 baris/halaman).
- **Verifikasi Wajib**: Setiap perubahan kode harus lulus `bun run lint`, `bunx tsc --noEmit`, dan `bun run build` dengan 0 error.
