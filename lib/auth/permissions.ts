export const SUPERADMIN_ROLE_CODE = "superadmin" as const;

export const DEFAULT_ROLE_CODES = {
  SUPERADMIN: "superadmin",
  ADMIN: "admin",
  UNIT: "unit",
  SUPERVISOR: "supervisor",
  TL: "tl",
  QC: "qc",
  PERSONEL: "personel",
} as const;

export const PERMISSIONS = {
  // Users
  USERS_READ: "users:read",
  USERS_CREATE: "users:create",
  USERS_UPDATE: "users:update",
  USERS_DELETE: "users:delete",

  // Roles & Permissions
  ROLES_READ: "roles:read",
  ROLES_CREATE: "roles:create",
  ROLES_UPDATE: "roles:update",
  ROLES_DELETE: "roles:delete",

  // Units & Unit Groups
  UNITS_READ: "units:read",
  UNITS_MANAGE: "units:manage",

  // Periods
  PERIODS_READ: "periods:read",
  PERIODS_MANAGE: "periods:manage",

  // Master KPI (KpiDefinition)
  KPI_DEFINITION_READ: "kpi_definition:read",
  KPI_DEFINITION_MANAGE: "kpi_definition:manage",

  // KPI Entries (Realisasi Bulanan)
  KPI_ENTRY_READ: "kpi_entry:read",
  KPI_ENTRY_CREATE: "kpi_entry:create",
  KPI_ENTRY_UPDATE: "kpi_entry:update",
  KPI_ENTRY_CHECK: "kpi_entry:check",
  KPI_ENTRY_DELETE: "kpi_entry:delete",

  // Audit Log
  AUDIT_LOG_READ: "audit_log:read",

  // Reports / Dashboard
  REPORTS_READ: "reports:read",
  REPORTS_EXPORT: "reports:export",

  // Settings
  SETTINGS_READ: "settings:read",
  SETTINGS_UPDATE: "settings:update",

  // People & Coaching (Pembinaan SDM)
  PERSONNEL_READ: "personnel:read",
  PERSONNEL_MANAGE: "personnel:manage",
  COACHING_READ: "coaching:read",
  COACHING_CREATE: "coaching:create",
  COACHING_NC_CREATE: "coaching:nc_create",
  COACHING_APPROVE: "coaching:approve",
  COACHING_COMMIT: "coaching:commit",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface PermissionSeedDefinition {
  code: PermissionCode;
  resource: string;
  action: string;
  description: string;
}

export const DEFAULT_PERMISSIONS: readonly PermissionSeedDefinition[] = [
  // Users
  {
    code: PERMISSIONS.USERS_READ,
    resource: "users",
    action: "read",
    description: "Melihat daftar dan detail pengguna",
  },
  {
    code: PERMISSIONS.USERS_CREATE,
    resource: "users",
    action: "create",
    description: "Membuat akun pengguna baru",
  },
  {
    code: PERMISSIONS.USERS_UPDATE,
    resource: "users",
    action: "update",
    description: "Mengubah data pengguna dan assign role/unit",
  },
  {
    code: PERMISSIONS.USERS_DELETE,
    resource: "users",
    action: "delete",
    description: "Menghapus akun pengguna",
  },

  // Roles
  {
    code: PERMISSIONS.ROLES_READ,
    resource: "roles",
    action: "read",
    description: "Melihat daftar role dan permission",
  },
  {
    code: PERMISSIONS.ROLES_CREATE,
    resource: "roles",
    action: "create",
    description: "Membuat role baru",
  },
  {
    code: PERMISSIONS.ROLES_UPDATE,
    resource: "roles",
    action: "update",
    description: "Mengubah role dan matriks permission",
  },
  {
    code: PERMISSIONS.ROLES_DELETE,
    resource: "roles",
    action: "delete",
    description: "Menghapus role non-sistem",
  },

  // Units
  {
    code: PERMISSIONS.UNITS_READ,
    resource: "units",
    action: "read",
    description: "Melihat daftar grup unit dan unit kerja",
  },
  {
    code: PERMISSIONS.UNITS_MANAGE,
    resource: "units",
    action: "manage",
    description: "Mengelola grup unit dan unit kerja",
  },

  // Periods
  {
    code: PERMISSIONS.PERIODS_READ,
    resource: "periods",
    action: "read",
    description: "Melihat daftar periode bulanan KPI",
  },
  {
    code: PERMISSIONS.PERIODS_MANAGE,
    resource: "periods",
    action: "manage",
    description: "Membuat, membuka, dan mengunci periode bulanan KPI",
  },

  // Master KPI
  {
    code: PERMISSIONS.KPI_DEFINITION_READ,
    resource: "kpi_definition",
    action: "read",
    description: "Melihat daftar master definisi KPI",
  },
  {
    code: PERMISSIONS.KPI_DEFINITION_MANAGE,
    resource: "kpi_definition",
    action: "manage",
    description: "Membuat, mengubah, import, dan menonaktifkan master KPI",
  },

  // KPI Entry
  {
    code: PERMISSIONS.KPI_ENTRY_READ,
    resource: "kpi_entry",
    action: "read",
    description: "Melihat isian realisasi KPI bulanan",
  },
  {
    code: PERMISSIONS.KPI_ENTRY_CREATE,
    resource: "kpi_entry",
    action: "create",
    description: "Mengisi realisasi KPI bulanan unit",
  },
  {
    code: PERMISSIONS.KPI_ENTRY_UPDATE,
    resource: "kpi_entry",
    action: "update",
    description: "Mengubah realisasi KPI bulanan unit",
  },
  {
    code: PERMISSIONS.KPI_ENTRY_CHECK,
    resource: "kpi_entry",
    action: "check",
    description: "Memverifikasi / mengecek atau meminta revisi isian KPI",
  },
  {
    code: PERMISSIONS.KPI_ENTRY_DELETE,
    resource: "kpi_entry",
    action: "delete",
    description: "Menghapus isian realisasi KPI",
  },

  // Audit Log
  {
    code: PERMISSIONS.AUDIT_LOG_READ,
    resource: "audit_log",
    action: "read",
    description: "Melihat riwayat audit perubahan data KPI",
  },

  // Reports
  {
    code: PERMISSIONS.REPORTS_READ,
    resource: "reports",
    action: "read",
    description: "Melihat dashboard agregasi dan laporan KPI",
  },
  {
    code: PERMISSIONS.REPORTS_EXPORT,
    resource: "reports",
    action: "export",
    description: "Export laporan KPI (CSV/Excel/PDF)",
  },

  // Settings
  {
    code: PERMISSIONS.SETTINGS_READ,
    resource: "settings",
    action: "read",
    description: "Melihat halaman pengaturan workspace",
  },
  {
    code: PERMISSIONS.SETTINGS_UPDATE,
    resource: "settings",
    action: "update",
    description: "Mengubah pengaturan workspace",
  },

  // People & Coaching (Pembinaan SDM)
  {
    code: PERMISSIONS.PERSONNEL_READ,
    resource: "personnel",
    action: "read",
    description: "Melihat data personel / anggota tim NSOC",
  },
  {
    code: PERMISSIONS.PERSONNEL_MANAGE,
    resource: "personnel",
    action: "manage",
    description: "Menambah, mengubah, import, dan menghapus data personel",
  },
  {
    code: PERMISSIONS.COACHING_READ,
    resource: "coaching",
    action: "read",
    description: "Melihat dashboard, riwayat, dan detail pembinaan SDM",
  },
  {
    code: PERMISSIONS.COACHING_CREATE,
    resource: "coaching",
    action: "create",
    description: "Membuat pembinaan SDM dan memvalidasi temuan eksternal",
  },
  {
    code: PERMISSIONS.COACHING_NC_CREATE,
    resource: "coaching",
    action: "nc_create",
    description: "Menginput temuan eksternal (Non-Conformity / NC)",
  },
  {
    code: PERMISSIONS.COACHING_APPROVE,
    resource: "coaching",
    action: "approve",
    description: "Menyetujui atau menolak usulan BATL / SP1 / SP2 / SP3",
  },
  {
    code: PERMISSIONS.COACHING_COMMIT,
    resource: "coaching",
    action: "commit",
    description: "Mengisi komitmen perbaikan pembinaan SDM",
  },
];

export interface RoleSeedDefinition {
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: readonly PermissionCode[];
}

const ALL_PERMISSION_CODES = DEFAULT_PERMISSIONS.map((p) => p.code);

export const DEFAULT_ROLES: readonly RoleSeedDefinition[] = [
  {
    code: DEFAULT_ROLE_CODES.SUPERADMIN,
    name: "Super Admin",
    description: "Akses penuh ke seluruh fitur, role, unit, dan pengaturan sistem",
    isSystem: true,
    permissions: ALL_PERMISSION_CODES,
  },
  {
    code: DEFAULT_ROLE_CODES.ADMIN,
    name: "Admin",
    description:
      "Kelola pengguna, master unit, periode, master KPI, verifikasi isian KPI, dan audit log untuk semua unit",
    isSystem: true,
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.USERS_CREATE,
      PERMISSIONS.USERS_UPDATE,
      PERMISSIONS.ROLES_READ,
      PERMISSIONS.UNITS_READ,
      PERMISSIONS.UNITS_MANAGE,
      PERMISSIONS.PERIODS_READ,
      PERMISSIONS.PERIODS_MANAGE,
      PERMISSIONS.KPI_DEFINITION_READ,
      PERMISSIONS.KPI_DEFINITION_MANAGE,
      PERMISSIONS.KPI_ENTRY_READ,
      PERMISSIONS.KPI_ENTRY_CREATE,
      PERMISSIONS.KPI_ENTRY_UPDATE,
      PERMISSIONS.KPI_ENTRY_CHECK,
      PERMISSIONS.KPI_ENTRY_DELETE,
      PERMISSIONS.AUDIT_LOG_READ,
      PERMISSIONS.REPORTS_READ,
      PERMISSIONS.REPORTS_EXPORT,
      PERMISSIONS.SETTINGS_READ,
      PERMISSIONS.SETTINGS_UPDATE,
      PERMISSIONS.PERSONNEL_READ,
      PERMISSIONS.PERSONNEL_MANAGE,
      PERMISSIONS.COACHING_READ,
      PERMISSIONS.COACHING_CREATE,
      PERMISSIONS.COACHING_NC_CREATE,
      PERMISSIONS.COACHING_APPROVE,
      PERMISSIONS.COACHING_COMMIT,
    ],
  },
  {
    code: DEFAULT_ROLE_CODES.UNIT,
    name: "Unit",
    description:
      "Leader / operator unit: melihat dashboard unit, input realisasi KPI, kelola data anggota, dan pembinaan SDM unitnya",
    isSystem: true,
    permissions: [
      PERMISSIONS.KPI_ENTRY_READ,
      PERMISSIONS.KPI_ENTRY_CREATE,
      PERMISSIONS.KPI_ENTRY_UPDATE,
      PERMISSIONS.PERSONNEL_READ,
      PERMISSIONS.PERSONNEL_MANAGE,
      PERMISSIONS.COACHING_READ,
      PERMISSIONS.COACHING_CREATE,
      PERMISSIONS.COACHING_NC_CREATE,
      PERMISSIONS.COACHING_COMMIT,
    ],
  },
  {
    code: DEFAULT_ROLE_CODES.SUPERVISOR,
    name: "Supervisor / Koordinator",
    description:
      "Kelola data personel area, input KPI unit, terbit langsung & setujui BATL/SP1, usulkan SP2/SP3",
    isSystem: true,
    permissions: [
      PERMISSIONS.KPI_ENTRY_READ,
      PERMISSIONS.KPI_ENTRY_CREATE,
      PERMISSIONS.KPI_ENTRY_UPDATE,
      PERMISSIONS.PERSONNEL_READ,
      PERMISSIONS.PERSONNEL_MANAGE,
      PERMISSIONS.COACHING_READ,
      PERMISSIONS.COACHING_CREATE,
      PERMISSIONS.COACHING_NC_CREATE,
      PERMISSIONS.COACHING_APPROVE,
      PERMISSIONS.COACHING_COMMIT,
    ],
  },
  {
    code: DEFAULT_ROLE_CODES.TL,
    name: "Team Leader",
    description:
      "Kelola data anggota unit/tim, input KPI unit, membuat Coaching/CFS/Konseling, mengusulkan BATL/SP1, dan validasi NC",
    isSystem: true,
    permissions: [
      PERMISSIONS.KPI_ENTRY_READ,
      PERMISSIONS.KPI_ENTRY_CREATE,
      PERMISSIONS.KPI_ENTRY_UPDATE,
      PERMISSIONS.PERSONNEL_READ,
      PERMISSIONS.PERSONNEL_MANAGE,
      PERMISSIONS.COACHING_READ,
      PERMISSIONS.COACHING_CREATE,
      PERMISSIONS.COACHING_NC_CREATE,
      PERMISSIONS.COACHING_COMMIT,
    ],
  },
  {
    code: DEFAULT_ROLE_CODES.QC,
    name: "QC / Eksternal",
    description: "Menginput dan memantau temuan pembinaan eksternal (NC)",
    isSystem: true,
    permissions: [
      PERMISSIONS.PERSONNEL_READ,
      PERMISSIONS.COACHING_READ,
      PERMISSIONS.COACHING_NC_CREATE,
    ],
  },
  {
    code: DEFAULT_ROLE_CODES.PERSONEL,
    name: "Agent / Personel",
    description:
      "Melihat riwayat pembinaan pribadi dan mengisi komitmen perbaikan",
    isSystem: true,
    permissions: [PERMISSIONS.COACHING_READ, PERMISSIONS.COACHING_COMMIT],
  },
];
