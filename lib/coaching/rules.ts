import { DEFAULT_ROLE_CODES, SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import type { UserAccess } from "@/lib/auth/rbac";

export const COACHING_TYPES = [
  { key: "Coaching", label: "Coaching", months: 3, issueRank: 2, directRank: 4 },
  {
    key: "CFS",
    label: "CFS (Coaching for Success)",
    months: 3,
    issueRank: 2,
    directRank: 4,
  },
  { key: "Konseling", label: "Konseling", months: 3, issueRank: 2, directRank: 4 },
  {
    key: "BATL",
    label: "BATL (Berita Acara Teguran Lisan)",
    months: 6,
    issueRank: 2,
    directRank: 4,
  },
  { key: "SP1", label: "SP1", months: 6, issueRank: 2, directRank: 4 },
  { key: "SP2", label: "SP2", months: 6, issueRank: 3, directRank: 4 },
  { key: "SP3", label: "SP3", months: 6, issueRank: 3, directRank: 4 },
] as const;

export type CoachingTypeKey = (typeof COACHING_TYPES)[number]["key"];

export const COACHING_CATEGORIES = [
  "Coaching for Success",
  "KPI Not Achieved",
  "Ketidaksesuaian Prosedur (ROG)",
  "Disiplin & Kehadiran",
  "Pengembangan Kompetensi",
] as const;

export const COACHING_SOURCES = [
  "Team Leader",
  "Quality Assurance (QC)",
  "Telkomsel",
  "NOC Manager",
] as const;

export const COACHING_ERROR_CODES = [
  {
    code: "401",
    label: "Keterlambatan pembukaan tiket (MTTO melebihi SLA)",
    kpiHint: "MTTO",
  },
  {
    code: "402",
    label: "Keterlambatan broadcast event/insiden (MTTB)",
    kpiHint: "MTTB",
  },
  {
    code: "403",
    label: "Kesalahan / keterlambatan demarkasi (MTTD)",
    kpiHint: "MTTD",
  },
  {
    code: "404",
    label: "Lost monitoring alarm / event (tidak ada tiket)",
    kpiHint: "LOST",
  },
  {
    code: "405",
    label: "RCA tidak valid / tidak sesuai temuan regional",
    kpiHint: "RCA",
  },
  {
    code: "406",
    label: "Keterlambatan resolusi / penutupan tiket",
    kpiHint: "CLOSURE, RESOLUTION, MTTR, MTTC",
  },
  {
    code: "407",
    label: "Laporan terlambat / tidak lengkap",
    kpiHint: "REPORT, AUTOMATION, DASHBOARD",
  },
  {
    code: "408",
    label: "Tidak mengikuti SOP / matriks eskalasi",
    kpiHint: "SOP / GENERIC",
  },
  {
    code: "409",
    label: "Kehadiran & disiplin shift",
    kpiHint: "ADMIN / SHIFT",
  },
  {
    code: "410",
    label: "Dokumentasi / input tiket tidak lengkap",
    kpiHint: "DOKUMENTASI",
  },
  {
    code: "411",
    label: "Komunikasi & koordinasi",
    kpiHint: "KOORDINASI",
  },
] as const;

export const COACHING_STATUSES = [
  "WAIT_TL",
  "WAIT_APPROVAL",
  "WAIT_COMMITMENT",
  "CLOSED",
  "RECON",
] as const;

export type CoachingStatus = (typeof COACHING_STATUSES)[number];

export type CoachingRoleLevel =
  | "admin"
  | "supervisor"
  | "tl"
  | "qc"
  | "personel"
  | "stakeholder"
  | "none";

export function resolveCoachingRole(
  actor: Pick<UserAccess, "isSuperadmin" | "roleCodes">
): CoachingRoleLevel {
  if (
    actor.isSuperadmin ||
    actor.roleCodes.includes(SUPERADMIN_ROLE_CODE) ||
    actor.roleCodes.includes(DEFAULT_ROLE_CODES.ADMIN)
  ) {
    return "admin";
  }
  if (
    actor.roleCodes.includes(DEFAULT_ROLE_CODES.LEADER) ||
    actor.roleCodes.includes("supervisor")
  ) {
    return "supervisor";
  }
  if (actor.roleCodes.includes("tl") || actor.roleCodes.includes("unit")) {
    return "tl";
  }
  if (actor.roleCodes.includes("qc")) {
    return "qc";
  }
  if (actor.roleCodes.includes("personel")) {
    return "personel";
  }
  if (actor.roleCodes.includes(DEFAULT_ROLE_CODES.STAKEHOLDER)) {
    return "stakeholder";
  }
  return "none";
}

export function coachingRoleRank(role: CoachingRoleLevel): number {
  switch (role) {
    case "admin":
      return 4;
    case "supervisor":
      return 3;
    case "tl":
      return 2;
    case "qc":
    case "personel":
      return 1;
    default:
      return 0;
  }
}

export function coachingRoleLabel(role: CoachingRoleLevel): string {
  switch (role) {
    case "admin":
      return "Admin / Super Admin";
    case "supervisor":
      return "Leader";
    case "tl":
      return "Team Leader";
    case "qc":
      return "QC / Eksternal";
    case "personel":
      return "Agent / Personel";
    case "stakeholder":
      return "Stakeholder";
    default:
      return "Operator";
  }
}

export function coachingScopeDescription(role: CoachingRoleLevel): string {
  switch (role) {
    case "admin":
      return "Seluruh personel & pembinaan";
    case "supervisor":
      return "Unit kerja & anggota tim saya";
    case "tl":
      return "Tim & unit kerja yang saya pegang";
    case "qc":
      return "Temuan eksternal (NC)";
    case "personel":
      return "Data pembinaan saya sendiri";
    case "stakeholder":
      return "Seluruh personel & pembinaan (hanya lihat)";
    default:
      return "Terbatas";
  }
}

export function getCoachingTypeRule(type: string) {
  return (
    COACHING_TYPES.find((t) => t.key === type) ?? COACHING_TYPES[0]
  );
}

export function allowedCoachingTypesForRole(role: CoachingRoleLevel) {
  const r = coachingRoleRank(role);
  return COACHING_TYPES.filter((t) => r >= t.issueRank);
}

export function needsApprovalForType(
  role: CoachingRoleLevel,
  type: string
): boolean {
  const rule = getCoachingTypeRule(type);
  return coachingRoleRank(role) < rule.directRank;
}

export function approverLevelForType(_type: string): "ADMIN" {
  void _type;
  return "ADMIN";
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addMonthsIso(isoDate: string, months: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) {
    const fallback = new Date();
    fallback.setUTCMonth(fallback.getUTCMonth() + months);
    return fallback.toISOString().slice(0, 10);
  }
  dt.setUTCMonth(dt.getUTCMonth() + months);
  return dt.toISOString().slice(0, 10);
}

export function isActiveSanction(item: {
  status: string;
  expiryDate: string | null;
}): boolean {
  if (
    item.status === "RECON" ||
    item.status === "WAIT_TL" ||
    item.status === "WAIT_APPROVAL"
  ) {
    return false;
  }
  if (!item.expiryDate) return false;
  return item.expiryDate >= todayIsoDate();
}

export function computeSanctionLabel(
  existingCases: ReadonlyArray<{
    id: number;
    type: string;
    status: string;
    expiryDate: string | null;
  }>,
  type: string,
  hasKpi: boolean,
  excludeCaseId?: number
): string {
  const activeSameType = existingCases.filter(
    (c) =>
      c.type === type &&
      isActiveSanction(c) &&
      (excludeCaseId === undefined || c.id !== excludeCaseId)
  ).length;
  const n = activeSameType + 1;
  const major = Math.ceil(n / 3);
  const minor = ((n - 1) % 3) + 1;
  return `${hasKpi ? "KPI" : "ROG"}: ${type} ${major}.${minor}`;
}

export function computeEscalationHint(
  activeCases: ReadonlyArray<{ type: string }>
): string {
  const has = (t: string) => activeCases.some((c) => c.type === t);
  const coachCount = activeCases.filter(
    (c) => c.type === "Coaching" || c.type === "CFS"
  ).length;

  if (has("SP2")) {
    return "SP2 aktif: pengulangan berikutnya mengarah ke SP3 (review HR).";
  }
  if (has("SP1")) {
    return "SP1 aktif: pertimbangkan eskalasi ke SP2 jika berulang.";
  }
  if (has("BATL")) {
    return "BATL aktif: pertimbangkan eskalasi ke SP1 jika berulang.";
  }
  if (has("Konseling")) {
    return "Konseling aktif: pertimbangkan BATL jika berulang.";
  }
  if (coachCount >= 2) {
    return `${coachCount} coaching aktif: pertimbangkan eskalasi ke Konseling.`;
  }
  return "Belum ada eskalasi aktif: mulai dengan Coaching.";
}

export function inferErrorCodeFromMetric(metric: string): string {
  const m = metric.toLowerCase();
  if (m.includes("mtto") || m.includes("open")) return "401";
  if (m.includes("mttb") || m.includes("broadcast")) return "402";
  if (m.includes("mttd") || m.includes("demarc")) return "403";
  if (m.includes("lost")) return "404";
  if (m.includes("rca") || m.includes("root cause")) return "405";
  if (
    m.includes("mttr") ||
    m.includes("mttc") ||
    m.includes("closing") ||
    m.includes("resolv") ||
    m.includes("otr")
  ) {
    return "406";
  }
  if (m.includes("report") || m.includes("automation") || m.includes("analytic")) {
    return "407";
  }
  if (m.includes("attendance") || m.includes("24x7") || m.includes("shift")) {
    return "409";
  }
  return "408";
}

export function getErrorCodeLabel(code: string): string {
  return (
    COACHING_ERROR_CODES.find((item) => item.code === code)?.label ?? code
  );
}

export const COACHING_ACCESS_MATRIX = [
  {
    feature: "Cakupan data",
    stakeholder: "Semua unit & personel (read-only)",
    leader: "Unit kerja & anggota timnya",
    admin: "Semua unit & personel",
    superadmin: "Semua unit & seluruh sistem",
  },
  {
    feature: "Dashboard SDM",
    stakeholder: "Lihat semua unit",
    leader: "Unit / timnya",
    admin: "Semua unit",
    superadmin: "Semua unit",
  },
  {
    feature: "Data personel / anggota",
    stakeholder: "Lihat saja (tanpa ubah)",
    leader: "Tambah, ubah & import (unitnya)",
    admin: "Penuh + hapus",
    superadmin: "Penuh + hapus",
  },
  {
    feature: "Temuan eksternal (NC)",
    stakeholder: "Lihat saja (tanpa input/validasi)",
    leader: "Input & validasi / Recon (unitnya)",
    admin: "Input & validasi / Recon (semua)",
    superadmin: "Input & validasi / Recon (semua)",
  },
  {
    feature: "Coaching, CFS, Konseling",
    stakeholder: "Lihat di History",
    leader: "Usulan -> persetujuan Admin / Super Admin",
    admin: "Terbit langsung + setujui / Recon",
    superadmin: "Terbit langsung + setujui / Recon",
  },
  {
    feature: "BATL & SP1",
    stakeholder: "Lihat di History",
    leader: "Usulan -> persetujuan Admin / Super Admin",
    admin: "Terbit langsung + setujui / Recon",
    superadmin: "Terbit langsung + setujui / Recon",
  },
  {
    feature: "SP2 & SP3",
    stakeholder: "Lihat di History",
    leader: "Usulan -> persetujuan Admin / Super Admin",
    admin: "Terbit langsung + setujui / Recon",
    superadmin: "Terbit langsung + setujui / Recon",
  },
  {
    feature: "Isi komitmen perbaikan",
    stakeholder: "-",
    leader: "Mewakili (sesi tatap muka)",
    admin: "Mewakili",
    superadmin: "Mewakili",
  },
  {
    feature: "History & Export CSV",
    stakeholder: "Lihat semua (tanpa Export CSV)",
    leader: "Lihat unitnya",
    admin: "Lihat semua + Export CSV",
    superadmin: "Lihat semua + Export CSV",
  },
] as const;
