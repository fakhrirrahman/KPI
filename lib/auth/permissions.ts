export const SUPERADMIN_ROLE_CODE = "superadmin" as const;

export const DEFAULT_ROLE_CODES = {
  SUPERADMIN: "superadmin",
  ADMIN: "admin",
  MANAGER: "manager",
  EMPLOYEE: "employee",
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

  // KPI
  KPI_READ: "kpi:read",
  KPI_CREATE: "kpi:create",
  KPI_UPDATE: "kpi:update",
  KPI_DELETE: "kpi:delete",
  KPI_SUBMIT: "kpi:submit",
  KPI_APPROVE: "kpi:approve",

  // Reports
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
    description: "Mengubah data pengguna dan assign role",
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

  // KPI
  {
    code: PERMISSIONS.KPI_READ,
    resource: "kpi",
    action: "read",
    description: "Melihat daftar dan detail KPI",
  },
  {
    code: PERMISSIONS.KPI_CREATE,
    resource: "kpi",
    action: "create",
    description: "Membuat indikator & target KPI",
  },
  {
    code: PERMISSIONS.KPI_UPDATE,
    resource: "kpi",
    action: "update",
    description: "Mengubah indikator & target KPI",
  },
  {
    code: PERMISSIONS.KPI_DELETE,
    resource: "kpi",
    action: "delete",
    description: "Menghapus KPI",
  },
  {
    code: PERMISSIONS.KPI_SUBMIT,
    resource: "kpi",
    action: "submit",
    description: "Menginput realisasi / capaian KPI",
  },
  {
    code: PERMISSIONS.KPI_APPROVE,
    resource: "kpi",
    action: "approve",
    description: "Menyetujui atau menilai realisasi KPI",
  },

  // Reports
  {
    code: PERMISSIONS.REPORTS_READ,
    resource: "reports",
    action: "read",
    description: "Melihat laporan dan analitik KPI",
  },
  {
    code: PERMISSIONS.REPORTS_EXPORT,
    resource: "reports",
    action: "export",
    description: "Export laporan KPI (CSV/PDF)",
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
    description: "Akses penuh ke seluruh fitur, role, dan pengaturan sistem",
    isSystem: true,
    permissions: ALL_PERMISSION_CODES,
  },
  {
    code: DEFAULT_ROLE_CODES.ADMIN,
    name: "Admin",
    description: "Kelola pengguna, master KPI, laporan, dan pengaturan",
    isSystem: true,
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.USERS_CREATE,
      PERMISSIONS.USERS_UPDATE,
      PERMISSIONS.ROLES_READ,
      PERMISSIONS.KPI_READ,
      PERMISSIONS.KPI_CREATE,
      PERMISSIONS.KPI_UPDATE,
      PERMISSIONS.KPI_DELETE,
      PERMISSIONS.KPI_SUBMIT,
      PERMISSIONS.KPI_APPROVE,
      PERMISSIONS.REPORTS_READ,
      PERMISSIONS.REPORTS_EXPORT,
      PERMISSIONS.SETTINGS_READ,
      PERMISSIONS.SETTINGS_UPDATE,
    ],
  },
  {
    code: DEFAULT_ROLE_CODES.MANAGER,
    name: "Manager",
    description: "Kelola KPI tim, setujui capaian, dan lihat laporan",
    isSystem: true,
    permissions: [
      PERMISSIONS.KPI_READ,
      PERMISSIONS.KPI_CREATE,
      PERMISSIONS.KPI_UPDATE,
      PERMISSIONS.KPI_SUBMIT,
      PERMISSIONS.KPI_APPROVE,
      PERMISSIONS.REPORTS_READ,
      PERMISSIONS.REPORTS_EXPORT,
      PERMISSIONS.SETTINGS_READ,
    ],
  },
  {
    code: DEFAULT_ROLE_CODES.EMPLOYEE,
    name: "Employee",
    description: "Melihat KPI pribadi dan menginput realisasi capaian",
    isSystem: true,
    permissions: [
      PERMISSIONS.KPI_READ,
      PERMISSIONS.KPI_SUBMIT,
      PERMISSIONS.SETTINGS_READ,
    ],
  },
];
