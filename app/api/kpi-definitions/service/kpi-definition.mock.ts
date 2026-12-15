import type { KpiDefinitionDto } from "@/app/api/kpi-definitions/payload/kpi-definition.payload";
import { MOCK_SCORING_SCHEMES } from "@/app/api/scoring-schemes/service/scoring-scheme.mock";
import type { UnitDto } from "@/app/api/units/payload/unit.payload";
import { summarizeScoringScheme } from "@/lib/kpi/scoring";

const NOW = "2026-07-01T00:00:00.000Z";

export const MOCK_MASTER_UNITS: UnitDto[] = [
  {
    id: 1,
    unitGroupId: 1,
    code: "NIM_L1",
    name: "NIM (L1)",
    level: "L1",
    sortOrder: 1,
    isActive: true,
    unitGroup: { id: 1, code: "NSIM", name: "NSIM", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 2,
    unitGroupId: 1,
    code: "SIM_L1",
    name: "SIM (L1)",
    level: "L1",
    sortOrder: 2,
    isActive: true,
    unitGroup: { id: 1, code: "NSIM", name: "NSIM", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 3,
    unitGroupId: 1,
    code: "NCM_SPM_L1",
    name: "NCM / SPM (L1)",
    level: "L1",
    sortOrder: 3,
    isActive: true,
    unitGroup: { id: 1, code: "NSIM", name: "NSIM", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 4,
    unitGroupId: 2,
    code: "FBB_L1",
    name: "FBB (L1)",
    level: "L1",
    sortOrder: 4,
    isActive: true,
    unitGroup: { id: 2, code: "FBB", name: "FBB", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 5,
    unitGroupId: 3,
    code: "SVC_SUPPORT_L1",
    name: "Service Support (L1)",
    level: "L1",
    sortOrder: 5,
    isActive: true,
    unitGroup: {
      id: 3,
      code: "SERVICE_SUPPORT",
      name: "Service Support",
      inTotalScore: true,
    },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 6,
    unitGroupId: 1,
    code: "NIM_L2",
    name: "NIM (L2)",
    level: "L2",
    sortOrder: 6,
    isActive: true,
    unitGroup: { id: 1, code: "NSIM", name: "NSIM", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 7,
    unitGroupId: 1,
    code: "SIM_L2",
    name: "SIM (L2)",
    level: "L2",
    sortOrder: 7,
    isActive: true,
    unitGroup: { id: 1, code: "NSIM", name: "NSIM", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 8,
    unitGroupId: 1,
    code: "NOIM_L2",
    name: "NOIM (L2)",
    level: "L2",
    sortOrder: 8,
    isActive: true,
    unitGroup: { id: 1, code: "NSIM", name: "NSIM", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 9,
    unitGroupId: 4,
    code: "IREG_L2",
    name: "IREG (L2)",
    level: "L2",
    sortOrder: 9,
    isActive: true,
    unitGroup: { id: 4, code: "MENE", name: "MENE", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 10,
    unitGroupId: 4,
    code: "RANOP_L2",
    name: "RANOP (L2)",
    level: "L2",
    sortOrder: 10,
    isActive: true,
    unitGroup: { id: 4, code: "MENE", name: "MENE", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 11,
    unitGroupId: 2,
    code: "FBB_L2",
    name: "FBB (L2)",
    level: "L2",
    sortOrder: 11,
    isActive: true,
    unitGroup: { id: 2, code: "FBB", name: "FBB", inTotalScore: true },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 12,
    unitGroupId: 5,
    code: "AUTOMATION",
    name: "Automation (L1/L2)",
    level: "L2",
    sortOrder: 12,
    isActive: true,
    unitGroup: {
      id: 5,
      code: "AUTOMATION",
      name: "Automation",
      inTotalScore: true,
    },
    createdAt: NOW,
    updatedAt: NOW,
  },
];

function findScheme(code: string) {
  const scheme = MOCK_SCORING_SCHEMES.find((s) => s.code === code) ?? null;
  if (!scheme) return null;
  return {
    id: scheme.id,
    code: scheme.code,
    name: scheme.name,
    description: scheme.description,
    valueType: scheme.valueType,
    direction: scheme.direction,
    unitLabel: scheme.unitLabel,
    isActive: scheme.isActive,
    tiers: scheme.tiers,
  };
}

function makeMockKpi(
  id: number,
  unitCode: string,
  schemeCode: string,
  input: {
    code: string;
    service: string;
    scope: string;
    metric: string;
    description: string;
    target: string;
    periodMeasurement: string;
    sourceData: string;
    weight: number;
    sortOrder: number;
  }
): KpiDefinitionDto {
  const unit =
    MOCK_MASTER_UNITS.find((u) => u.code === unitCode) ?? MOCK_MASTER_UNITS[0]!;
  const scheme = findScheme(schemeCode);
  return {
    id,
    unitId: unit.id,
    scoringSchemeId: scheme?.id ?? null,
    unit: {
      id: unit.id,
      code: unit.code,
      name: unit.name,
      level: unit.level,
      unitGroupId: unit.unitGroupId,
    },
    scoringScheme: scheme,
    code: input.code,
    service: input.service,
    scope: input.scope,
    metric: input.metric,
    description: input.description,
    target: input.target,
    periodMeasurement: input.periodMeasurement,
    sourceData: input.sourceData,
    weight: input.weight,
    scoringCriteria: scheme ? summarizeScoringScheme(scheme) : null,
    sortOrder: input.sortOrder,
    isActive: true,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

/**
 * Data mock Master KPI List berbasis struktur workbook Y2 (Agustus 2025 - Juli 2026)
 * yang terhubung langsung ke Master Scoring.
 */
export const MOCK_KPI_DEFINITIONS: KpiDefinitionDto[] = [
  makeMockKpi(101, "NIM_L1", "MTTO_MIN_10_15", {
    code: "NIM1-MTTO",
    service: "Network Incident Management",
    scope: "Alarm Monitoring & Ticketing",
    metric: "MTTO (Mean Time To Open)",
    description:
      "Kecepatan pembukaan tiket gangguan jaringan sejak alarm muncul di sistem monitoring INAP.",
    target: "<= 10 Menit",
    periodMeasurement: "Monthly",
    sourceData: "INAP / Ticketing System",
    weight: 4,
    sortOrder: 1,
  }),
  makeMockKpi(102, "NIM_L1", "MTTD_MIN_25_30", {
    code: "NIM1-MTTD",
    service: "Network Incident Management",
    scope: "Incident Dispatch",
    metric: "MTTD (Mean Time To Dispatch)",
    description:
      "Waktu eskalasi dan distribusi tiket insiden prioritas ke tim L2 atau operasional regional.",
    target: "<= 25 Menit",
    periodMeasurement: "Monthly",
    sourceData: "Ticketing System",
    weight: 3,
    sortOrder: 2,
  }),
  makeMockKpi(103, "NIM_L1", "DELIVERY_3_TIER", {
    code: "NIM1-RPT",
    service: "Network Incident Management",
    scope: "Shift Handover & Daily Report",
    metric: "Ketepatan Release Report Harian",
    description:
      "Kepatuhan pengiriman laporan rekap insiden dan handover shift sesuai jadwal operasional.",
    target: "On Time (100%)",
    periodMeasurement: "Per Shift",
    sourceData: "Report Release / WhatsApp",
    weight: 2,
    sortOrder: 3,
  }),
  makeMockKpi(104, "SIM_L1", "MTTO_MIN_10_15", {
    code: "SIM1-MTTO",
    service: "Service Incident Management",
    scope: "Service Alerting",
    metric: "MTTO Tiket Layanan Digital & Core",
    description:
      "Respon awal pembuatan tiket gangguan layanan suara, data, dan VAS.",
    target: "<= 10 Menit",
    periodMeasurement: "Monthly",
    sourceData: "INAP / Evita",
    weight: 4,
    sortOrder: 4,
  }),
  makeMockKpi(105, "SIM_L1", "MTTC_MIN_60_120", {
    code: "SIM1-MTTC",
    service: "Service Incident Management",
    scope: "Incident Containment",
    metric: "MTTC (Mean Time To Contain)",
    description:
      "Kecepatan isolasi dampak layanan untuk mencegah meluasnya gangguan pelanggan.",
    target: "<= 60 Menit",
    periodMeasurement: "Monthly",
    sourceData: "Ticketing System",
    weight: 4,
    sortOrder: 5,
  }),
  makeMockKpi(106, "NCM_SPM_L1", "SLA_PCT_97_4T", {
    code: "NCM1-CRQ",
    service: "Network Change Management",
    scope: "Change Execution & Compliance",
    metric: "Kepatuhan Eksekusi Change Request (CRQ)",
    description:
      "Persentase change request yang dieksekusi sesuai jadwal maintenance window tanpa rollback.",
    target: ">= 97%",
    periodMeasurement: "Monthly",
    sourceData: "Ticketing System / eTSA",
    weight: 5,
    sortOrder: 6,
  }),
  makeMockKpi(107, "NCM_SPM_L1", "BINARY_24X7", {
    code: "NCM1-ZEROERR",
    service: "Network Change Management",
    scope: "Operational Quality",
    metric: "Zero Human Error pada Eksekusi CRQ",
    description:
      "Tidak ada gangguan jaringan akibat kesalahan prosedur eksekusi perubahan.",
    target: "0 Error (24x7)",
    periodMeasurement: "Monthly",
    sourceData: "Audit Change / INAP",
    weight: 3,
    sortOrder: 7,
  }),
  makeMockKpi(108, "FBB_L1", "SLA_PCT_97_4T", {
    code: "FBB1-SLA",
    service: "Fixed Broadband Operations",
    scope: "FBB Incident Handling",
    metric: "SLA Handling Gangguan FBB Massal",
    description:
      "Persentase tiket gangguan Fixed Broadband yang ditangani sesuai target waktu SLA.",
    target: ">= 97%",
    periodMeasurement: "Monthly",
    sourceData: "IPDM / Ticketing System",
    weight: 5,
    sortOrder: 8,
  }),
  makeMockKpi(109, "SVC_SUPPORT_L1", "DELIVERY_4_TIER", {
    code: "SUP1-PMO",
    service: "Service Support & PMO",
    scope: "Project Delivery",
    metric: "Ketepatan Deliverable Project Support",
    description:
      "Kepatuhan penyelesaian dokumentasi, koordinasi vendor, dan milestone proyek NSOC.",
    target: "On Time",
    periodMeasurement: "Monthly",
    sourceData: "Report Release",
    weight: 3,
    sortOrder: 9,
  }),
  makeMockKpi(110, "NIM_L2", "MTTR_HR_8_12", {
    code: "NIM2-MTTR",
    service: "Network Incident Management L2",
    scope: "Major Incident Resolution",
    metric: "MTTR Network Major (Crit 3j / Maj 8j / Min 13j)",
    description:
      "Rata-rata waktu pemulihan total gangguan jaringan pada lini penyelesaian L2.",
    target: "< 8 Jam (Major)",
    periodMeasurement: "Monthly",
    sourceData: "INAP / iNEOM",
    weight: 5,
    sortOrder: 10,
  }),
  makeMockKpi(111, "NIM_L2", "RCA_PCT_85_4T", {
    code: "NIM2-RCA",
    service: "Problem Management L2",
    scope: "Root Cause Analysis",
    metric: "Ketepatan Penyelesaian RCA Major Incident",
    description:
      "Persentase dokumen RCA yang diserahkan dan disetujui tepat waktu sesuai SLA problem management.",
    target: ">= 85%",
    periodMeasurement: "Monthly",
    sourceData: "Evita / Ticketing System",
    weight: 3,
    sortOrder: 11,
  }),
  makeMockKpi(112, "SIM_L2", "SLA_PCT_97_4T", {
    code: "SIM2-SLA",
    service: "Service Incident Management L2",
    scope: "Service Restoration",
    metric: "SLA Restorasi Layanan Core & Digital",
    description:
      "Pencapaian SLA penyelesaian gangguan layanan yang dieskalasi dari L1 ke tim L2 SIM.",
    target: ">= 97%",
    periodMeasurement: "Monthly",
    sourceData: "Ticketing System",
    weight: 4,
    sortOrder: 12,
  }),
  makeMockKpi(113, "NOIM_L2", "BINARY_24X7", {
    code: "NOIM2-AVAIL",
    service: "Network Operation Infrastructure",
    scope: "Monitoring Platform Availability",
    metric: "Kesiapan Sistem Monitoring 24x7",
    description:
      "Ketersediaan operasional sistem monitoring NMS/INAP tanpa downtime tidak terencana.",
    target: "24x7 Compliance",
    periodMeasurement: "Monthly",
    sourceData: "INAP / Platform Health",
    weight: 3,
    sortOrder: 13,
  }),
  makeMockKpi(114, "IREG_L2", "DELIVERY_3_TIER", {
    code: "IREG2-RPT",
    service: "MENE - IREG Operations",
    scope: "Regional Coordination",
    metric: "Ketepatan Laporan Integrasi & Eskalasi Regional",
    description:
      "Pengiriman laporan berkala dan tindak lanjut integrasi jaringan antar regional.",
    target: "On Time",
    periodMeasurement: "Monthly",
    sourceData: "Report Release / iNEOM",
    weight: 2.5,
    sortOrder: 14,
  }),
  makeMockKpi(115, "RANOP_L2", "RCA_PCT_85_4T", {
    code: "RANOP2-OPT",
    service: "MENE - RAN Optimization",
    scope: "Radio Performance",
    metric: "Closure Rekomendasi Optimasi RAN",
    description:
      "Persentase penyelesaian rekomendasi optimasi sel dan degradasi radio access network.",
    target: ">= 85%",
    periodMeasurement: "Monthly",
    sourceData: "iNEOM / Evita",
    weight: 2.5,
    sortOrder: 15,
  }),
  makeMockKpi(116, "FBB_L2", "MTTR_HR_8_12", {
    code: "FBB2-MTTR",
    service: "Fixed Broadband L2",
    scope: "Backbone & OLT Restoration",
    metric: "MTTR Gangguan OLT & Backbone FBB",
    description:
      "Rata-rata durasi pemulihan insiden perangkat OLT dan transmisi Fixed Broadband.",
    target: "< 8 Jam",
    periodMeasurement: "Monthly",
    sourceData: "IPDM / Ticketing System",
    weight: 5,
    sortOrder: 16,
  }),
  makeMockKpi(117, "AUTOMATION", "COUNT_DELIVERABLE_4", {
    code: "AUTO-SCRIPT",
    service: "NSOC Automation & Tooling",
    scope: "Workflow Automation",
    metric: "Deliverable Skrip Otomasi & Dashboard",
    description:
      "Jumlah inisiatif otomasi alarm, auto-ticketing, atau integrasi dashboard yang live di produksi.",
    target: ">= 4 Inisiatif / Kuartal",
    periodMeasurement: "Quarter",
    sourceData: "Git Repository / Release Note",
    weight: 4,
    sortOrder: 17,
  }),
];

function matchRealUnit(
  realUnits: UnitDto[],
  mockUnitCode: string,
  mockLevel: string
): UnitDto {
  const upper = mockUnitCode.toUpperCase();
  const byExact = realUnits.find((u) => u.code.toUpperCase() === upper);
  if (byExact) return byExact;

  const byHint = (keyword: string, lvl?: string) =>
    realUnits.find(
      (u) =>
        (!lvl || u.level.toUpperCase() === lvl) &&
        (u.code.toUpperCase().includes(keyword) ||
          u.name.toUpperCase().includes(keyword))
    );

  if (mockLevel === "L1") {
    return (
      byHint("NSOC", "L1") ??
      realUnits.find((u) => u.level.toUpperCase() === "L1") ??
      realUnits[0]!
    );
  }

  if (upper.includes("NIM") || upper.includes("NOIM")) {
    return (
      byHint("NIM", "L2") ??
      realUnits.find((u) => u.level.toUpperCase() === "L2") ??
      realUnits[0]!
    );
  }

  if (upper.includes("SIM")) {
    return (
      byHint("SIM", "L2") ??
      realUnits.find((u) => u.level.toUpperCase() === "L2") ??
      realUnits[0]!
    );
  }

  if (upper.includes("IREG") || upper.includes("RANOP") || upper.includes("FBB")) {
    return (
      byHint("MENE", "L2") ??
      realUnits.find((u) => u.level.toUpperCase() === "L2") ??
      realUnits[0]!
    );
  }

  return (
    realUnits.find((u) => u.level.toUpperCase() === "SUPPORTING") ??
    realUnits.find((u) => u.level.toUpperCase() === mockLevel) ??
    realUnits[0]!
  );
}

/**
 * Memetakan data mock Master KPI ke daftar Unit asli dari menu /units
 * (mis. L1 NSOC, L2 NIM, L2 SIM, L2 MENE, Supporting) agar konsisten saat presentasi.
 */
export function buildMockKpiDefinitionsForUnits(
  realUnits: UnitDto[]
): KpiDefinitionDto[] {
  if (realUnits.length === 0) {
    return MOCK_KPI_DEFINITIONS;
  }

  return MOCK_KPI_DEFINITIONS.map((item) => {
    const targetUnit = matchRealUnit(
      realUnits,
      item.unit?.code ?? "",
      item.unit?.level ?? "L2"
    );
    return {
      ...item,
      unitId: targetUnit.id,
      unit: {
        id: targetUnit.id,
        code: targetUnit.code,
        name: targetUnit.name,
        level: targetUnit.level,
        unitGroupId: targetUnit.unitGroupId,
      },
    };
  });
}
