export const SUPERADMIN_ROLE_CODE = "superadmin" as const;

export const DEFAULT_ROLE_CODES = {
  SUPERADMIN: "superadmin",
  ADMIN: "admin",
  UNIT: "unit",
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
    ],
  },
  {
    code: DEFAULT_ROLE_CODES.UNIT,
    name: "Unit",
    description:
      "Melihat dan menginput realisasi KPI bulanan sesuai unit kerja yang dipegang",
    isSystem: true,
    permissions: [
      PERMISSIONS.UNITS_READ,
      PERMISSIONS.PERIODS_READ,
      PERMISSIONS.KPI_DEFINITION_READ,
      PERMISSIONS.KPI_ENTRY_READ,
      PERMISSIONS.KPI_ENTRY_CREATE,
      PERMISSIONS.KPI_ENTRY_UPDATE,
      PERMISSIONS.REPORTS_READ,
      PERMISSIONS.SETTINGS_READ,
    ],
  },
];
