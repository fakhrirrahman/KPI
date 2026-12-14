# Analisis Kekurangan ERD & Roadmap Pengembangan Aplikasi KPI

Dokumen ini merangkum hasil review terhadap desain ERD aplikasi KPI, membandingkannya dengan kondisi codebase `kpi` saat ini, serta menyusun daftar lengkap apa saja yang perlu diperbaiki dan dibuat secara bertahap.

---

## 1. Apa yang Sudah Bagus di ERD Saat Ini?

Sebelum masuk ke kekurangan, fondasi pemikiran di ERD kamu sebenarnya sudah kuat di beberapa hal penting:

1. **Pemisahan RBAC + Unit Scoping (`UserRole.unitId`)**
   - Memisahkan `User`, `Role`, `Permission`, `RolePermission`, dan `UserRole` dengan tambahan `unitId` (nullable) adalah pola yang tepat untuk membedakan **ADMIN** (akses semua unit) dan **UNIT** (terbatas pada unit tertentu).
2. **Pemisahan `UnitGroup` dan `Unit` dengan flag `inTotalScore`**
   - Flag `inTotalScore` di `UnitGroup` sangat bersih untuk memisahkan 4 grup operasional (ikut Total Score) dengan grup **Supporting** (`inTotalScore = false`).
3. **Pemisahan Master (`KPIDefinition`) vs Transaksi Bulanan (`KPIEntry`)**
   - 120 KPI disimpan sebagai master di `KPIDefinition`, sedangkan realisasi tiap bulan disimpan di `KPIEntry`. Ini sudah sesuai normalisasi database.
4. **Desain `AuditLog` yang sudah memikirkan Snapshot**
   - Menyimpan `actorName`, `actorRole`, `oldValues (json)`, `newValues (json)`, `changedFields`, dan `reason` adalah praktik sangat baik agar histori audit tetap akurat meskipun nama/role user berubah di masa depan.

---

## 2. Kekurangan & Masalah pada ERD (Harus Diperbaiki Dulu)

### A. Masalah Kritis (Berisiko Bug Database & Logika Bisnis)

#### 1. Tabel `Period` Hilang (Orphan FK & Bentrok Antar Tahun)
- **Masalah:**
  - Di tabel `AuditLog` ada kolom `FK periodId`, **tetapi tabel `Period`-nya tidak ada di ERD**.
  - Di tabel `KPIEntry` hanya ada kolom `month` **tanpa `year` atau `periodId`**. Jika hanya menyimpan bulan (`Januari` / `1..12`), data Januari 2026 dan Januari 2027 akan bentrok.
- **Solusi:**
  - Tambahkan tabel **`Period`** dengan kolom: `id`, `year` (`Int`), `month` (`Int`, 1–12), `label` (misal `"2026-01"` / `"Januari 2026"`), `status` (`OPEN` | `LOCKED` | `CLOSED`), `lockedAt`, `lockedById`, `createdAt`, `updatedAt`, dengan `UNIQUE(year, month)`.
  - Ganti kolom `month` di `KPIEntry` menjadi `FK periodId` → `Period.id`.
  - **Manfaat tambahan:** Admin bisa **mengunci periode bulanan** (`LOCKED`) agar Unit tidak bisa mengubah nilai KPI setelah deadline/review selesai.

#### 2. Kontradiksi Relasi & Nama Kolom di `KPIDefinition`
- **Masalah:**
  - Di dalam kotak `KPIDefinition` tertulis `FK UnitGroupId`, tetapi garis relasinya mengarah ke tabel `Unit`, dan di catatan teks tertulis `unitId`.
- **Solusi:**
  - Perbaiki kolom di `KPIDefinition` menjadi **`unitId`** (`FK` → `Unit.id`). Karena `Unit` sudah punya `unitGroupId`, maka dari `KPIDefinition` otomatis bisa diketahui grupnya lewat `Unit -> UnitGroup`.

#### 3. Tidak Ada Unique Constraint di Tabel Penting (Rawan Data Duplikat)
Beberapa tabel wajib punya aturan **UNIQUE** di level database:
- **`KPIEntry`**: wajib `UNIQUE(kpiDefinitionId, periodId)`. Catatan kamu menyebutkan *"1 baris = 1 KPI × 1 bulan"* — tanpa unique constraint ini, 1 KPI di bulan yang sama bisa ter-input lebih dari sekali.
- **`UserRole`**: karena `unitId` bisa `NULL` (untuk Admin), `PK` memang harus pakai `id` (bukan composite PK). Namun wajib tambahkan unique constraint pada `(userId, roleId, unitId)` (di PostgreSQL 15+ gunakan `NULLS NOT DISTINCT` atau partial unique index saat `unitId IS NULL`) agar satu user tidak bisa punya role `ADMIN` (unit `NULL`) dua kali.
- **`RolePermission`**: wajib `UNIQUE(roleId, permissionId)` (atau pakai composite PK `(roleId, permissionId)` seperti di codebase sekarang).
- **Master Codes & Akun**: `User.email`, `User.username`, `Role.code`, `Permission.code`, `UnitGroup.code`, `Unit.code`, dan `KPIDefinition.code` wajib `UNIQUE`.

#### 4. Relasi `AuditLog` Belum Terhubung & `entityId` Bersifat Polymorphic
- **Masalah:**
  - `userId` dan `unitId` di `AuditLog` belum memiliki garis relasi/FK ke `User` dan `Unit`.
  - `entityId` diberi label `FK`, padahal `AuditLog` mencatat banyak jenis entitas (`KPIEntry`, `KPIDefinition`, `User`, `Period`, dll.). Di PostgreSQL, satu kolom `entityId` tidak bisa dibuat Foreign Key constraint ke banyak tabel sekaligus.
- **Solusi:**
  - Jadikan `userId` (`Int?` → `User.id`) dan `unitId` (`Int?` → `Unit.id`) dan `periodId` (`Int?` → `Period.id`) sebagai **nullable FK dengan `ON DELETE SET NULL`** (supaya jejak audit tidak ikut terhapus jika user/unit dihapus).
  - Hapus label `FK` dari `entityId`; jadikan kolom biasa (`String` atau `Int`) dan pasang **composite index** `(entityType, entityId)` serta index di `(occurredAt)`, `(unitId, periodId)`, dan `(userId)`.

---

### B. Kesalahan Label & Typo di Diagram ERD

Hal-hal berikut perlu dirapikan agar penamaan kolom di database konsisten (gunakan `camelCase` di Prisma):

| Tabel | Tertulis di ERD | Seharusnya | Catatan |
| --- | --- | --- | --- |
| `Permission` | `FK code` | `UQ code` | `code` adalah kunci unik, bukan Foreign Key |
| `Permission` | `FK createdAt` | `createdAt` | Timestamp biasa, bukan Foreign Key |
| `RolePermission` | `roleId`, `permissionId` | `FK roleId`, `FK permissionId` | Lupa diberi tanda `FK` + `UQ(roleId, permissionId)` |
| `User` | `password` | `passwordHash` | Lebih jelas bahwa isinya hash, sekaligus cocok dengan codebase saat ini |
| `KPIDefinition` | `FK UnitGroupId` | `FK unitId` | Salah nama kolom (harusnya ke `Unit`) |
| `KPIDefinition` | `Matrix` | `metric` (cek Excel) | Pastikan apakah istilah bisnisnya *Metric* atau memang *Matrix* |
| `KPIEntry` | `achimentstatus` | `achievementStatus` | Typo |
| `KPIEntry` | `ischaked` | `isChecked` | Typo |
| `KPIEntry` | `chechkby (user)` | `checkedById` | Typo + standar penamaan FK |
| `KPIEntry` | `checkAt` | `checkedAt` | Konsistensi past tense |
| `KPIEntry` | `createBy (User)` | `createdById` | Typo + standar penamaan FK |
| `KPIEntry` | `createct` | `createdAt` | Typo |
| `KPIEntry` | `Key update ad` | `updatedAt` | Typo + bukan `Key` |
| `AuditLog` | `ipAddress.,` | `ipAddress` | Ada tanda baca berlebih |

---

### C. Kolom & Pertimbangan Bisnis yang Sebaiknya Ditambahkan

1. **`User.isActive` (`Boolean`, default `true`)**
   - Untuk menonaktifkan akun karyawan yang resign/pindah tanpa menghapus data historis `KPIEntry` dan `AuditLog`. (Di codebase saat ini kolom ini sudah ada).
2. **Kejelasan `Unit.level` untuk Grup `Supporting`**
   - Di ERD tertulis `level (L1 / L2)`, padahal di `UnitGroup` ada 5 grup termasuk **Supporting**.
   - Sebaiknya gunakan enum `UnitLevel`: `L1`, `L2`, `SUPPORTING` (atau buat `level` nullable jika Supporting tidak punya level).
3. **Kolom Pendukung di `UnitGroup`, `Unit`, dan `KPIDefinition`**
   - `sortOrder` (`Int`, default `0`): agar urutan 5 grup, 17 unit, dan 120 KPI di dashboard & tabel selalu rapi sesuai urutan Excel, bukan acak berdasarkan ID.
   - `isActive` (`Boolean`, default `true`) + `createdAt` & `updatedAt` di semua tabel master.
   - `KPIDefinition.code` (`String`, `UNIQUE`): kode unik KPI (misal `SIM-01`) supaya fitur **Import Excel** bisa melakukan *upsert* (update jika sudah ada, insert jika baru) tanpa menduplikasi 120 baris KPI.
   - **Versioning / Tahun di `KPIDefinition` (Sangat Disarankan):** Jika tahun depan bobot (`weight`) atau `target` sebuah KPI berubah, mengedit langsung 1 baris `KPIDefinition` akan mengubah kalkulasi histori tahun lalu. Opsi aman:
     - Simpan `effectiveYear` (`Int`) di `KPIDefinition`, **atau**
     - Simpan snapshot `weightSnapshot` & `weightedScore` di `KPIEntry` saat data diisi/dicek.
4. **Alur Status & Catatan Review di `KPIEntry`**
   - Saat ini hanya ada `isChecked` (`Boolean`). Jika Admin menemukan isian Unit salah dan ingin mengembalikan untuk direvisi, belum ada tempat untuk status revisi dan alasannya.
   - Disarankan tambah:
     - `status`: enum `DRAFT` | `SUBMITTED` | `CHECKED` | `REVISION` (tetap bisa sinkron dengan `isChecked`).
     - `reviewNote` (`String?`): catatan dari Admin saat cek/minta revisi.
     - `updatedById` (`Int?` FK → `User.id`): mencatat siapa terakhir mengubah isian.
     - `evidenceUrl` (`String?`, opsional): jika Unit perlu melampirkan link/dokumen bukti capaian.
5. **Kejelasan Tipe Data Angka vs Teks**
   - `weight`: pakai `Decimal(5, 2)` (contoh `12.50` untuk 12.5%), **jangan `Int`**.
   - `score`: pakai `Decimal(6, 2)` (atau `Float`/`Decimal` sesuai skala penilaian KPI, misal 0–100 atau 0–5).
   - `target` & `actualValue`: pakai `String` jika di Excel formatnya beragam (misal `99.9%`, `<= 15 menit`, `0 incident`), atau tambahkan `actualNumeric` (`Decimal?`) jika ingin membuat grafik tren angka.

---

## 3. Desain ERD Revisi (Usulan Final)

```mermaid
erDiagram
    User ||--o{ UserRole : "memiliki"
    Role ||--o{ UserRole : "diberikan ke"
    Unit ||--o{ UserRole : "cakupan unit (nullable)"
    Role ||--o{ RolePermission : "memiliki"
    Permission ||--o{ RolePermission : "dipakai di"

    UnitGroup ||--o{ Unit : "menaungi"
    Unit ||--o{ KpiDefinition : "memiliki master KPI"
    KpiDefinition ||--o{ KpiEntry : "diisi per periode"
    Period ||--o{ KpiEntry : "periode bulanan"

    User ||--o{ KpiEntry : "createdBy"
    User ||--o{ KpiEntry : "updatedBy (nullable)"
    User ||--o{ KpiEntry : "checkedBy (nullable)"

    User ||--o{ AuditLog : "pelaku (nullable)"
    Unit ||--o{ AuditLog : "unit terkait (nullable)"
    Period ||--o{ AuditLog : "periode terkait (nullable)"

    User {
        int id PK
        string email UK
        string username UK
        string name
        string passwordHash
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Role {
        int id PK
        string code UK
        string name
        string description
        boolean isSystem
        datetime createdAt
        datetime updatedAt
    }

    Permission {
        int id PK
        string code UK
        string resource
        string action
        string description
        datetime createdAt
    }

    UserRole {
        int id PK
        int userId FK
        int roleId FK
        int unitId FK "nullable: null = semua unit"
        datetime assignedAt
    }

    RolePermission {
        int roleId PK,FK
        int permissionId PK,FK
        datetime assignedAt
    }

    UnitGroup {
        int id PK
        string code UK
        string name
        boolean inTotalScore
        int sortOrder
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Unit {
        int id PK
        int unitGroupId FK
        string code UK
        string name
        string level "L1 | L2 | SUPPORTING"
        int sortOrder
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Period {
        int id PK
        int year "UK(year,month)"
        int month "1..12"
        string label
        string status "OPEN | LOCKED | CLOSED"
        datetime lockedAt
        int lockedById FK
        datetime createdAt
        datetime updatedAt
    }

    KpiDefinition {
        int id PK
        int unitId FK
        string code UK
        string service
        string scope
        string metric
        string description
        string target
        decimal weight
        string scoringCriteria
        int sortOrder
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    KpiEntry {
        int id PK
        int kpiDefinitionId FK "UK(kpiDefinitionId,periodId)"
        int periodId FK
        string actualValue
        decimal score
        decimal weightSnapshot
        string achievementStatus
        string remark
        string status "DRAFT | SUBMITTED | CHECKED | REVISION"
        boolean isChecked
        string reviewNote
        int checkedById FK
        datetime checkedAt
        int createdById FK
        int updatedById FK
        datetime createdAt
        datetime updatedAt
    }

    AuditLog {
        int id PK
        datetime occurredAt
        int userId FK "nullable"
        string actorName
        string actorRole
        string action
        string entityType
        string entityId "polymorphic, indexed"
        int unitId FK "nullable"
        int periodId FK "nullable"
        json oldValues
        json newValues
        json changedFields
        string reason
        string ipAddress
        string requestId
        string userAgent
    }
```

---

## 4. Perbandingan Kondisi Project `kpi` Saat Ini vs Target ERD

| Komponen | Status Saat Ini di Project | Yang Perlu Dilakukan |
| --- | --- | --- |
| `User`, `Role`, `Permission`, `RolePermission` | **Sudah ada** di `prisma/contract.prisma` + API + UI (`/users`, `/roles`) | Pertahankan. Sesuaikan daftar role & permission di `lib/auth/permissions.ts` dan `prisma/seed.ts` agar cocok dengan bisnis KPI (`SUPERADMIN` / `ADMIN` / `UNIT`). |
| `UserRole` | **Sudah ada**, tapi pakai `@@id([userId, roleId])` dan **belum ada `unitId`** | Ubah PK menjadi `id Int @id @default(autoincrement())`, tambah `unitId Int?` relasi ke `Unit`, dan tambah constraint anti-duplikasi. Update `lib/auth/rbac.ts` agar mengembalikan daftar `unitIds` yang boleh diakses user. |
| Model `Post` | **Ada** (model contoh dari template) | Hapus dari `prisma/contract.prisma` karena tidak dipakai di aplikasi KPI. |
| `UnitGroup` & `Unit` | **Belum ada** | Tambah model ke `contract.prisma`, seeder 5 grup & 17 unit, API (`app/api/unit-groups/`, `app/api/units/`), dan halaman Master Unit (Admin). |
| `Period` | **Belum ada** | Tambah model ke `contract.prisma`, API (`app/api/periods/`), dan fitur buka/kunci periode bulanan. |
| `KpiDefinition` | **Belum ada** | Tambah model ke `contract.prisma`, API (`app/api/kpi-definitions/`), halaman Master KPI + fitur **Import Excel 120 KPI**. |
| `KpiEntry` | **Belum ada** | Tambah model ke `contract.prisma`, API (`app/api/kpi-entries/`), halaman Input KPI Unit (dengan scoping unit) & halaman Verifikasi/Check Admin. |
| `AuditLog` | **Belum ada** | Tambah model ke `contract.prisma`, helper pencatat audit (`lib/audit/logger.ts`), API (`app/api/audit-logs/`), dan halaman Audit Log Viewer (Admin). |
| Dashboard Total Score | Halaman `/dashboard` masih placeholder | Bangun agregasi score per Unit, per UnitGroup (5 grup), dan Total Score (hanya `inTotalScore = true`) berdasarkan periode terpilih. |

---

## 5. Roadmap: Apa yang Harus Kamu Buat (Urutan Kerja)

Ikuti urutan ini supaya tidak bolak-balik merombak kode:

### Tahap 1 — Database Schema & Seeder
1. Finalisasi perubahan `prisma/contract.prisma`:
   - Hapus model `Post`.
   - Update `UserRole` (`id`, `unitId`).
   - Tambahkan `UnitGroup`, `Unit`, `Period`, `KpiDefinition`, `KpiEntry`, `AuditLog`.
2. Jalankan `bun run contract:emit` untuk memperbarui `prisma/contract.json` dan `prisma/contract.d.ts`.
3. Sinkronkan ke PostgreSQL (`bun prisma db init` / migrasi).
4. Perbarui `lib/auth/permissions.ts` dan `prisma/seed.ts`:
   - Seed permission KPI (misal `unit:manage`, `period:manage`, `kpi_definition:manage`, `kpi_entry:create`, `kpi_entry:update`, `kpi_entry:check`, `kpi_entry:delete`, `audit_log:read`, dll.).
   - Seed role (`SUPERADMIN`, `ADMIN`, `UNIT`).
   - Seed 5 `UnitGroup` (`L1 NSOC`, `L2 NOC`, `L2 SOC`, `L2 MENE`, `Supporting`) beserta 17 `Unit`.

### Tahap 2 — Upgrade RBAC & Unit Scoping
1. Update `lib/auth/rbac.ts` (`getUserAccess`) agar selain mengembalikan `roles` dan `permissions`, juga mengembalikan:
   - `hasAllUnitsAccess: boolean` (true jika user punya role `SUPERADMIN`/`ADMIN` atau `UserRole` dengan `unitId === null`),
   - `allowedUnitIds: number[]` (daftar `unitId` yang dipegang user).
2. Update `app/api/_http/auth.ts` dengan helper baru, misalnya `requireUnitAccess(auth, unitId)` agar user Unit **tidak bisa** mengintip atau mengedit KPI unit lain lewat manipulasi URL/API.
3. Update halaman & API `/users` agar saat Admin menetapkan role `UNIT` ke user, Admin bisa memilih unit yang dipegang user tersebut.

### Tahap 3 — Helper Audit Log & Perhitungan Score
1. Buat `lib/audit/logger.ts` untuk mencatat perubahan (`oldValues`, `newValues`, `changedFields`, `actorName`, `actorRole`, `ipAddress`, `userAgent`, `requestId`, `reason`) setiap kali ada mutasi penting (`KpiEntry`, `KpiDefinition`, `Period`, `UserRole`).
2. Buat pure helper perhitungan KPI di `lib/kpi/scoring.ts`:
   - Hitung kontribusi skor per KPI (`score`, `weight`, `weightedScore`).
   - Hitung skor per `Unit`, per `UnitGroup`, dan **Total Score** (hanya dari `UnitGroup` dengan `inTotalScore = true`).

### Tahap 4 — Backend REST API (Repository Pattern)
Buat folder per fitur di `app/api/<fitur>/` (dengan struktur `payload/`, `repository/`, `service/`, `controller/`, `routes/`) lalu daftarkan di `app/api/routes.ts`:
1. `app/api/unit-groups/` — CRUD & list 5 grup unit.
2. `app/api/units/` — CRUD & list 17 unit.
3. `app/api/periods/` — Buat periode bulanan, list periode, toggle `OPEN` / `LOCKED` / `CLOSED`.
4. `app/api/kpi-definitions/` — CRUD Master KPI + endpoint bulk import Excel (120 KPI).
5. `app/api/kpi-entries/` — List entry per periode & unit, upsert isian Unit, aksi `check`/`revision` oleh Admin.
6. `app/api/dashboard/` — Endpoint ringkasan Dashboard (Total Score, skor per 5 grup, skor per 17 unit, progres pengisian & pengecekan).
7. `app/api/audit-logs/` — List & filter audit log (berdasarkan periode, unit, user, tipe entitas, aksi).

### Tahap 5 — Frontend UI (`app/(dashboard)/` & `components/features/`)
1. **Update Sidebar (`components/layouts/AppSidebar.tsx`)**: tambahkan menu berdasarkan permission:
   - Dashboard
   - Input KPI (Unit & Admin)
   - Master KPI (Admin)
   - Master Unit & Periode (Admin)
   - Audit Log (Admin)
   - Users & Roles (Admin)
2. **Halaman Dashboard (`/dashboard`)**:
   - Filter Periode (Bulan & Tahun).
   - Kartu **Total Score** (4 grup `inTotalScore = true`) + kartu terpisah untuk **Supporting**.
   - Breakdown 5 `UnitGroup` dan 17 `Unit` + indikator status pengisian & pengecekan.
3. **Halaman Master Unit & Periode (`/units`, `/periods`)**:
   - Kelola grup, unit, dan buka/tutup periode bulanan.
4. **Halaman Master KPI (`/kpi/master`)**:
   - Tabel 120 KPI (filter per Unit, pencarian, tambah/edit/nonaktifkan).
   - Modal/halaman **Import dari Excel** dengan preview & validasi sebelum simpan.
5. **Halaman Input & Verifikasi KPI (`/kpi/entries`)**:
   - User Unit hanya melihat unit yang dipegangnya; Admin bisa filter semua unit.
   - Form/tabel input `actualValue`, `score`, `achievementStatus`, `remark` per bulan.
   - Tombol **Check / Verifikasi** (khusus Admin) + catatan revisi jika diperlukan.
6. **Halaman Audit Log (`/audit-logs`)**:
   - Tabel riwayat perubahan dengan filter + drawer/modal untuk melihat diff `oldValues` vs `newValues`.

---

## 6. Keputusan Bisnis yang Perlu Dikonfirmasi Sebelum Mulai Coding

Sebelum saya/kamu mengubah `prisma/contract.prisma`, pastikan 5 hal ini sudah fix:

1. **Role sistem:** Apakah tetap mempertahankan `SUPERADMIN` (yang sudah ada di project sekarang) + `ADMIN` + `UNIT`, atau hanya `ADMIN` dan `UNIT` saja?
2. **Format `actualValue` & `score`:** Apakah `score` diketik manual oleh Unit/Admin atau dihitung otomatis dari `actualValue` + `scoringCriteria`?
3. **Level untuk grup `Supporting`:** Nilai kolom `Unit.level` untuk unit di dalam grup `Supporting` diisi `SUPPORTING` atau boleh kosong (`null`)?
4. **Alur verifikasi Admin:** Apakah cukup checkbox sederhana `isChecked` (sudah dicek / belum), atau perlu status revisi (`DRAFT` → `SUBMITTED` → `CHECKED` / `REVISION`)?
5. **Perubahan KPI antar tahun:** Apakah target/bobot 120 KPI bisa berubah di tahun berikutnya? (Jika ya, sebaiknya simpan `weightSnapshot` di `KPIEntry` atau versi tahun di `KPIDefinition`).
