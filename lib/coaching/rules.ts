import { DEFAULT_ROLE_CODES, SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import type { UserAccess } from "@/lib/auth/rbac";

export const COACHING_TYPES = [
  { key: "Coaching", label: "Coaching", months: 3, issueRank: 2, directRank: 2 },
  {
    key: "CFS",
    label: "CFS (Coaching for Success)",
    months: 3,
    issueRank: 2,
    directRank: 2,
  },
  { key: "Konseling", label: "Konseling", months: 3, issueRank: 2, directRank: 2 },
  {
    key: "BATL",
    label: "BATL (Berita Acara Teguran Lisan)",
    months: 6,
    issueRank: 2,
    directRank: 3,
  },
  { key: "SP1", label: "SP1", months: 6, issueRank: 2, directRank: 3 },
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

export function approverLevelForType(type: string): "SUPERVISOR" | "ADMIN" {
  const rule = getCoachingTypeRule(type);
  return rule.directRank >= 4 ? "ADMIN" : "SUPERVISOR";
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
    personel: "Data sendiri",
    tl: "Anggota tim (TL = NIK saya)",
    supervisor: "Seluruh tim area (Supervisor = NIK saya)",
    admin: "Semua personel",
    qc: "Temuan NC",
  },
  {
    feature: "Dashboard pembinaan",
    personel: "-",
    tl: "Tim",
    supervisor: "Area",
    admin: "Semua",
    qc: "-",
  },
  {
    feature: "Data personel / anggota",
    personel: "-",
    tl: "Tambah & ubah anggota unit/tim",
    supervisor: "Tambah, ubah & import (area)",
    admin: "Penuh + hapus",
    qc: "Pilih saat input NC",
  },
  {
    feature: "Input temuan eksternal (NC)",
    personel: "-",
    tl: "Ya",
    supervisor: "Ya",
    admin: "Ya",
    qc: "Ya",
  },
  {
    feature: "Validasi NC / Recon",
    personel: "-",
    tl: "Ya (tim)",
    supervisor: "Ya (area)",
    admin: "Ya (semua)",
    qc: "-",
  },
  {
    feature: "Coaching, CFS, Konseling",
    personel: "-",
    tl: "Terbit langsung",
    supervisor: "Terbit langsung",
    admin: "Terbit langsung",
    qc: "-",
  },
  {
    feature: "BATL & SP1",
    personel: "-",
    tl: "Usulan -> persetujuan Supervisor",
    supervisor: "Terbit langsung + setujui usulan TL",
    admin: "Terbit langsung + setujui",
    qc: "-",
  },
  {
    feature: "SP2 & SP3",
    personel: "-",
    tl: "-",
    supervisor: "Usulan -> persetujuan Admin/HR",
    admin: "Terbit langsung + setujui",
    qc: "-",
  },
  {
    feature: "Isi komitmen perbaikan",
    personel: "Milik sendiri",
    tl: "Mewakili (sesi tatap muka)",
    supervisor: "Mewakili",
    admin: "Mewakili",
    qc: "-",
  },
  {
    feature: "History & export CSV",
    personel: "Milik sendiri",
    tl: "Tim",
    supervisor: "Area",
    admin: "Semua",
    qc: "-",
  },
] as const;
