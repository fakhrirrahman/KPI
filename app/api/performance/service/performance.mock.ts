import type {
  KpiMonthlyPoint,
  MonthlyPeriodItem,
  PerformanceDataset,
  PerformanceKpiRow,
  PerformanceUnitItem,
  ScorecardStatus,
} from "@/app/api/performance/service/performance.types";

const MONTHS: ReadonlyArray<{ full: string; short: string }> = [
  { full: "Januari", short: "Jan" },
  { full: "Februari", short: "Feb" },
  { full: "Maret", short: "Mar" },
  { full: "April", short: "Apr" },
  { full: "Mei", short: "Mei" },
  { full: "Juni", short: "Jun" },
  { full: "Juli", short: "Jul" },
  { full: "Agustus", short: "Agu" },
  { full: "September", short: "Sep" },
  { full: "Oktober", short: "Okt" },
  { full: "November", short: "Nov" },
  { full: "Desember", short: "Des" },
];

export function statusFromAchievement(pct: number | null): ScorecardStatus {
  if (pct === null) return "na";
  if (pct >= 99.5) return "ok";
  if (pct >= 50) return "warn";
  return "bad";
}

function buildPeriods(year: number): MonthlyPeriodItem[] {
  return MONTHS.map((m, idx) => {
    const month = idx + 1;
    return {
      key: `${year}-${String(month).padStart(2, "0")}`,
      year,
      month,
      label: `${m.full} ${year}`,
      shortLabel: m.short,
    };
  });
}

interface MockKpiSeed {
  id: string;
  level: "L1" | "L2";
  dept: string;
  service: string;
  scope: string;
  metric: string;
  description: string;
  target: string;
  weight: number;
  unitType: "pct" | "min" | "hr" | "comp" | "count";
  direction: "higher" | "lower" | "exact";
  targetNumeric: number | null;
  sourceData: string;
  criteria: string;
  values: ReadonlyArray<number | string | null>;
  achievements: ReadonlyArray<number | null>;
}

function formatValues(
  unitType: MockKpiSeed["unitType"],
  raw: number | string | null
): { actualDisplay: string; compactDisplay: string; numericValue: number | null } {
  if (raw === null) {
    return { actualDisplay: "-", compactDisplay: "·", numericValue: null };
  }
  if (unitType === "comp") {
    const text = String(raw);
    const compact =
      text.toLowerCase().includes("on time") ||
      text.toLowerCase().includes("24x7") ||
      text.toLowerCase().includes("0 error")
        ? "✓"
        : text.toLowerCase().includes("late 1-2")
          ? "½"
          : "✗";
    return { actualDisplay: text, compactDisplay: compact, numericValue: null };
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return { actualDisplay: String(raw), compactDisplay: "-", numericValue: null };
  }
  switch (unitType) {
    case "pct":
      return {
        actualDisplay: `${num.toFixed(2)}%`,
        compactDisplay: `${num.toFixed(1)}%`,
        numericValue: num,
      };
    case "min":
      return {
        actualDisplay: `${num.toFixed(2)} mnt`,
        compactDisplay: `${num.toFixed(1)}`,
        numericValue: num,
      };
    case "hr":
      return {
        actualDisplay: `${num.toFixed(2)} jam`,
        compactDisplay: `${num.toFixed(1)}j`,
        numericValue: num,
      };
    case "count":
      return {
        actualDisplay: `${num} item`,
        compactDisplay: `${num}`,
        numericValue: num,
      };
  }
}

const MOCK_SEEDS: MockKpiSeed[] = [
  /* ===================== L1 SCORECARD ===================== */
  {
    id: "L1-001",
    level: "L1",
    dept: "NIM",
    service: "L1 Network Management",
    scope: "Event Management",
    metric: "Operational NOC Event Management Service Delivery",
    description:
      "Operasional NOC 24x7 tanpa jeda shift dengan pemantauan alarm jaringan secara cepat dan akurat.",
    target: "24x7",
    weight: 2,
    unitType: "comp",
    direction: "exact",
    targetNumeric: null,
    sourceData: "Ticketing System",
    criteria: "24x7 (100%) | >=1 shift off (0%)",
    values: [
      "24x7", "24x7", "24x7", "24x7", "24x7", "24x7",
      "24x7", "24x7", "24x7", "24x7", "24x7", "24x7",
    ],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L1-002",
    level: "L1",
    dept: "NIM",
    service: "L1 Network Management",
    scope: "Event Management",
    metric: "MTTO (Mean Time to Open) Event Ticket",
    description:
      "Rata-rata waktu pembukaan tiket gangguan jaringan sejak alarm muncul di INAP.",
    target: "<= 10 mnt",
    weight: 5,
    unitType: "min",
    direction: "lower",
    targetNumeric: 10,
    sourceData: "INAP / Ticketing System",
    criteria: "<= 10 mnt (100%) | 11 - 15 mnt (50%) | > 15 mnt (0%)",
    values: [9.4, 9.1, 8.9, 9.6, 8.7, 8.5, 9.8, 9.2, 8.6, 9.5, 11.4, 9.1],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 50, 100],
  },
  {
    id: "L1-003",
    level: "L1",
    dept: "NIM",
    service: "L1 Network Management",
    scope: "Event Management",
    metric: "Closing Ticket Network Event",
    description:
      "Persentase tiket event jaringan yang ditutup sesuai prosedur terhadap seluruh tiket terbit.",
    target: ">= 97%",
    weight: 3,
    unitType: "pct",
    direction: "higher",
    targetNumeric: 97,
    sourceData: "Ticketing System",
    criteria: ">= 97% (100%) | 91-96% (50%) | 85-90% (25%) | < 85% (0%)",
    values: [97.4, 97.8, 98.1, 97.5, 98.3, 98.0, 97.2, 98.4, 98.6, 97.9, 97.6, 98.5],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L1-004",
    level: "L1",
    dept: "NIM",
    service: "L1 Network Management",
    scope: "Event Management",
    metric: "MTTB (Mean Time to Broadcast) Event",
    description:
      "Kecepatan broadcast informasi gangguan ke grup operasional setelah alarm jaringan muncul.",
    target: "<= 10 mnt",
    weight: 2,
    unitType: "min",
    direction: "lower",
    targetNumeric: 10,
    sourceData: "Ticketing System / Broadcast",
    criteria: "<= 10 mnt (100%) | 11 - 15 mnt (50%) | > 15 mnt (0%)",
    values: [8.8, 9.2, 8.6, 9.4, 9.0, 8.4, 9.7, 8.9, 8.5, 9.1, 9.8, 8.7],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L1-006",
    level: "L1",
    dept: "NIM",
    service: "L1 Network Management",
    scope: "Event Management",
    metric: "On Time Delivery NOC Event Shift Report",
    description:
      "Ketepatan waktu penyerahan laporan rekap shift harian operasional event jaringan.",
    target: "On Time",
    weight: 2,
    unitType: "comp",
    direction: "exact",
    targetNumeric: null,
    sourceData: "Report Release",
    criteria: "On Time (100%) | Late 1-2 (50%) | Late >2 (0%)",
    values: [
      "On Time", "On Time", "On Time", "Late 1-2", "On Time", "On Time",
      "On Time", "On Time", "On Time", "On Time", "Late 1-2", "On Time",
    ],
    achievements: [100, 100, 100, 50, 100, 100, 100, 100, 100, 100, 50, 100],
  },
  {
    id: "L1-007",
    level: "L1",
    dept: "SIM",
    service: "L1 SIM",
    scope: "B2C Service Surveillance",
    metric: "Mean Time To Open (MTTO) Service Incident",
    description:
      "Rata-rata waktu pembuatan tiket insiden layanan B2C sejak degradasi terdeteksi.",
    target: "<= 15 mnt",
    weight: 4,
    unitType: "min",
    direction: "lower",
    targetNumeric: 15,
    sourceData: "INAP / Evita",
    criteria: "<= 15 mnt (100%) | 15-20 mnt (50%) | > 20 mnt (0%)",
    values: [12.4, 13.1, 12.8, 13.5, 12.2, 11.9, 13.8, 12.6, 12.1, 13.4, 15.6, 12.9],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 50, 100],
  },
  {
    id: "L1-009",
    level: "L1",
    dept: "SIM",
    service: "L1 SIM",
    scope: "B2B Service Surveillance",
    metric: "Mean Time To Open (MTTO) B2B Degradation",
    description:
      "Kecepatan pembukaan tiket layanan korporat B2B sejak alert degradasi diterima.",
    target: "<= 15 mnt",
    weight: 4,
    unitType: "min",
    direction: "lower",
    targetNumeric: 15,
    sourceData: "Ticketing System",
    criteria: "<= 15 mnt (100%) | 15-20 mnt (50%) | > 20 mnt (0%)",
    values: [11.8, 12.0, 11.4, 12.3, 11.7, 11.2, 12.1, 11.5, 10.9, 11.8, 12.6, 11.3],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L1-013",
    level: "L1",
    dept: "NCM/SPM",
    service: "L1 Network Complaint Management",
    scope: "B2C Complaint Handling",
    metric: "Average of MTTD (Mean Time To Demarcate)",
    description:
      "Rata-rata waktu demarkasi tiket komplain pelanggan B2C sebelum eskalasi.",
    target: "<= 25 mnt",
    weight: 4,
    unitType: "min",
    direction: "lower",
    targetNumeric: 25,
    sourceData: "Ticketing System",
    criteria: "<= 25 mnt (100%) | 26-30 mnt (50%) | > 30 mnt (0%)",
    values: [21.5, 22.1, 20.8, 22.6, 21.2, 20.4, 23.1, 21.8, 20.9, 22.4, 24.1, 21.3],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L1-014",
    level: "L1",
    dept: "NCM/SPM",
    service: "L1 Network Complaint Management",
    scope: "B2C Complaint Handling",
    metric: "Validation Rate RCA Customer Complaint B2C",
    description:
      "Tingkat validasi Root Cause Analysis komplain pelanggan terhadap temuan regional.",
    target: ">= 85%",
    weight: 2,
    unitType: "pct",
    direction: "higher",
    targetNumeric: 85,
    sourceData: "Ticketing System",
    criteria: ">= 85% (100%) | 80-84% (67%) | 75-79% (33%) | < 75% (0%)",
    values: [83.2, 85.4, 86.1, 84.0, 86.8, 87.2, 82.5, 81.9, 85.5, 81.4, 78.6, 86.2],
    achievements: [67, 100, 100, 67, 100, 100, 67, 67, 100, 67, 33, 100],
  },
  {
    id: "L1-015",
    level: "L1",
    dept: "NCM/SPM",
    service: "L1 Network Complaint Management",
    scope: "B2C Complaint Handling",
    metric: "Resolved Ticket B2C Complaint Handling",
    description:
      "Persentase tiket komplain B2C berstatus resolved sesuai SLA bulanan.",
    target: ">= 97%",
    weight: 3,
    unitType: "pct",
    direction: "higher",
    targetNumeric: 97,
    sourceData: "Ticketing System",
    criteria: ">= 97% (100%) | 91-96% (50%) | 85-90% (25%) | < 85% (0%)",
    values: [96.2, 97.1, 97.5, 97.8, 98.0, 97.6, 97.1, 97.9, 98.2, 97.4, 96.4, 98.1],
    achievements: [50, 100, 100, 100, 100, 100, 100, 100, 100, 100, 50, 100],
  },
  {
    id: "L1-021",
    level: "L1",
    dept: "FBB",
    service: "L1 FBB",
    scope: "Service Management",
    metric: "MTTO Gangguan Fixed Broadband (FBB)",
    description:
      "Rata-rata waktu pembukaan tiket gangguan layanan Fixed Broadband dan IPTV.",
    target: "<= 15 mnt",
    weight: 4,
    unitType: "min",
    direction: "lower",
    targetNumeric: 15,
    sourceData: "IPDM / Ticketing System",
    criteria: "<= 15 mnt (100%) | 15-20 mnt (50%) | > 20 mnt (0%)",
    values: [13.5, 13.0, 12.7, 13.2, 12.5, 12.1, 14.2, 13.1, 12.4, 13.8, 14.4, 12.8],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L1-024",
    level: "L1",
    dept: "FBB",
    service: "L1 FBB",
    scope: "FBB B2C & B2B Complaint Handling",
    metric: "Resolved Ticket FBB B2C & B2B Complaint",
    description:
      "Persentase penyelesaian tiket komplain Fixed Broadband pelanggan B2C dan B2B.",
    target: ">= 98%",
    weight: 3,
    unitType: "pct",
    direction: "higher",
    targetNumeric: 98,
    sourceData: "IPDM / Ticketing System",
    criteria: ">= 98% (100%) | 91-97% (50%) | 85-90% (25%) | < 85% (0%)",
    values: [97.4, 98.1, 98.3, 98.0, 98.6, 98.5, 97.8, 98.4, 98.7, 98.1, 97.2, 98.4],
    achievements: [50, 100, 100, 100, 100, 100, 50, 100, 100, 100, 50, 100],
  },
  {
    id: "L1-031",
    level: "L1",
    dept: "SERVICE SUPPORT",
    service: "L1 Service Support",
    scope: "Administration Support",
    metric: "Punctuality & Compliance Administration Support",
    description:
      "Kepatuhan administrasi shift, absensi personel, dan eskalasi dokumen dukungan operasi.",
    target: "On Time",
    weight: 2,
    unitType: "comp",
    direction: "exact",
    targetNumeric: null,
    sourceData: "Report Release",
    criteria: "On Time (100%) | Late 1-2 (50%) | Late >2 (0%)",
    values: [
      "On Time", "On Time", "On Time", "On Time", "On Time", "On Time",
      "On Time", "On Time", "On Time", "On Time", "On Time", "On Time",
    ],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },

  /* ===================== L2 SCORECARD ===================== */
  {
    id: "L2-007",
    level: "L2",
    dept: "NIM",
    service: "L2 Network Incident Management",
    scope: "Network Event Validation & Analyst",
    metric: "Monitoring Event Ticket Validation until Closed",
    description:
      "Validasi akurasi tiket event jaringan yang dikelola L2 sampai status ditutup tuntas.",
    target: "On Time",
    weight: 1,
    unitType: "comp",
    direction: "exact",
    targetNumeric: null,
    sourceData: "INAP / iNEOM",
    criteria: "On Time (100%) | Late 1-2 (50%) | Late >2 (0%)",
    values: [
      "On Time", "On Time", "On Time", "On Time", "On Time", "On Time",
      "On Time", "On Time", "On Time", null, "On Time", "On Time",
    ],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, null, 100, 100],
  },
  {
    id: "L2-008",
    level: "L2",
    dept: "NIM",
    service: "L2 Network Incident Management",
    scope: "Network Event Validation & Analyst",
    metric: "Validating Data Event Trouble Ticket with Operational Team",
    description:
      "Sinkronisasi dan validasi data trouble ticket jaringan bersama tim operasional regional.",
    target: "On Time",
    weight: 1,
    unitType: "comp",
    direction: "exact",
    targetNumeric: null,
    sourceData: "Ticketing System",
    criteria: "On Time (100%) | Late 1-2 (50%) | Late >2 (0%)",
    values: [
      "On Time", "On Time", "On Time", "On Time", "On Time", "On Time",
      "On Time", "On Time", "On Time", null, "On Time", "On Time",
    ],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, null, 100, 100],
  },
  {
    id: "L2-009",
    level: "L2",
    dept: "NIM",
    service: "L2 Network Incident Management",
    scope: "Network Incident Management",
    metric: "Mean Time to Incident Demarcation (MTTD) & Broadcast",
    description:
      "Rata-rata waktu demarkasi insiden L2 dan broadcast awal ke stakeholder operasional.",
    target: "<= 20 mnt",
    weight: 3,
    unitType: "min",
    direction: "lower",
    targetNumeric: 20,
    sourceData: "INAP / Ticketing System",
    criteria: "<= 20 mnt (100%) | 21-25 mnt (50%) | > 25 mnt (0%)",
    values: [14.2, 13.8, 12.9, 13.4, 12.1, 11.8, 12.6, 12.2, 11.9, 11.7, 13.1, 11.5],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L2-010",
    level: "L2",
    dept: "NIM",
    service: "L2 Network Incident Management",
    scope: "Network Incident Management",
    metric: "On Time Network Incident Resolution (OTR)",
    description:
      "Persentase penyelesaian insiden jaringan L2 tepat waktu sesuai SLA Critical/Major/Minor.",
    target: ">= 97%",
    weight: 4,
    unitType: "pct",
    direction: "higher",
    targetNumeric: 97,
    sourceData: "INAP / iNEOM",
    criteria: ">= 97% (100%) | 91-96% (67%) | 85-90% (33%) | < 85% (0%)",
    values: [97.1, 97.4, 97.8, 97.2, 98.1, 97.9, 96.4, 97.5, 97.2, 94.32, 95.1, 97.8],
    achievements: [100, 100, 100, 100, 100, 100, 67, 100, 100, 67, 67, 100],
  },
  {
    id: "L2-014",
    level: "L2",
    dept: "NIM",
    service: "L2 Network Incident Management",
    scope: "Problem Management",
    metric: "Ketepatan Penyelesaian RCA Major Incident",
    description:
      "Persentase dokumen Root Cause Analysis insiden major yang diserahkan sesuai target SLA.",
    target: ">= 85%",
    weight: 3,
    unitType: "pct",
    direction: "higher",
    targetNumeric: 85,
    sourceData: "Evita / Ticketing System",
    criteria: ">= 85% (100%) | 80-84% (67%) | 75-79% (33%) | < 75% (0%)",
    values: [86.0, 87.2, 88.4, 86.5, 89.1, 90.0, 87.4, 88.6, 89.2, 88.0, 85.8, 90.4],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L2-018",
    level: "L2",
    dept: "SIM",
    service: "L2 Service Incident Management",
    scope: "Core & Digital Restoration",
    metric: "SLA Restorasi Layanan Core & Digital L2",
    description:
      "Pencapaian SLA pemulihan layanan core, data, dan digital yang dieskalasi dari L1.",
    target: ">= 97%",
    weight: 4,
    unitType: "pct",
    direction: "higher",
    targetNumeric: 97,
    sourceData: "Ticketing System",
    criteria: ">= 97% (100%) | 91-96% (50%) | 85-90% (25%) | < 85% (0%)",
    values: [97.8, 98.1, 98.4, 97.9, 98.6, 98.2, 97.5, 98.3, 98.5, 95.8, 97.4, 98.6],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 50, 100, 100],
  },
  {
    id: "L2-024",
    level: "L2",
    dept: "NOIM",
    service: "L2 Network Operation Infrastructure",
    scope: "Monitoring Platform Availability",
    metric: "Kesiapan Infrastruktur Monitoring NMS & INAP 24x7",
    description:
      "Ketersediaan sistem monitoring infrastruktur jaringan dan ticketing tanpa unplanned downtime.",
    target: "24x7",
    weight: 3,
    unitType: "comp",
    direction: "exact",
    targetNumeric: null,
    sourceData: "INAP / Platform Health",
    criteria: "24x7 (100%) | Downtime tidak terencana (0%)",
    values: [
      "24x7", "24x7", "24x7", "24x7", "24x7", "24x7",
      "24x7", "24x7", "24x7", "24x7", "24x7", "24x7",
    ],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "L2-032",
    level: "L2",
    dept: "IREG",
    service: "MENE - IREG Operations",
    scope: "Regional Escalation & Integration",
    metric: "Ketepatan Laporan & Eskalasi Integrasi Regional",
    description:
      "Kepatuhan pengiriman laporan bulanan integrasi dan koordinasi gangguan lintas regional.",
    target: "On Time",
    weight: 2.5,
    unitType: "comp",
    direction: "exact",
    targetNumeric: null,
    sourceData: "Report Release / iNEOM",
    criteria: "On Time (100%) | Late 1-2 (50%) | Late >2 (0%)",
    values: [
      "On Time", "On Time", "Late 1-2", "On Time", "On Time", "On Time",
      "Late 1-2", "On Time", "On Time", "On Time", "Late 1-2", "On Time",
    ],
    achievements: [100, 100, 50, 100, 100, 100, 50, 100, 100, 100, 50, 100],
  },
  {
    id: "L2-038",
    level: "L2",
    dept: "RANOP",
    service: "MENE - RAN Optimization",
    scope: "Radio Access Performance",
    metric: "Closure Rekomendasi Optimasi RAN Bulanan",
    description:
      "Persentase tindak lanjut rekomendasi optimasi sel dan degradasi radio access network.",
    target: ">= 85%",
    weight: 2.5,
    unitType: "pct",
    direction: "higher",
    targetNumeric: 85,
    sourceData: "iNEOM / Evita",
    criteria: ">= 85% (100%) | 80-84% (67%) | 75-79% (33%) | < 75% (0%)",
    values: [82.0, 84.5, 86.2, 85.8, 87.4, 88.1, 83.4, 86.0, 87.8, 84.2, 74.1, 86.9],
    achievements: [67, 67, 100, 100, 100, 100, 67, 100, 100, 67, 0, 100],
  },
  {
    id: "L2-045",
    level: "L2",
    dept: "FBB",
    service: "L2 Fixed Broadband Operations",
    scope: "Backbone & OLT Restoration",
    metric: "MTTR Gangguan OLT & Backbone FBB",
    description:
      "Rata-rata durasi pemulihan insiden perangkat OLT dan transmisi Fixed Broadband L2.",
    target: "< 8 jam",
    weight: 5,
    unitType: "hr",
    direction: "lower",
    targetNumeric: 8,
    sourceData: "IPDM / Ticketing System",
    criteria: "< 8 jam (100%) | 8-12 jam (50%) | > 12 jam (0%)",
    values: [6.8, 6.4, 6.1, 6.9, 6.2, 5.9, 7.4, 6.5, 6.3, 7.1, 8.6, 6.4],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 50, 100],
  },
  {
    id: "L2-058",
    level: "L2",
    dept: "AUTOMATION",
    service: "NSOC Automation & Tooling",
    scope: "Workflow Automation",
    metric: "Deliverable Skrip Otomasi & Integrasi Dashboard",
    description:
      "Jumlah inisiatif otomasi alarm, auto-ticketing, atau dashboard operasional yang dirilis.",
    target: ">= 4 item",
    weight: 4,
    unitType: "count",
    direction: "higher",
    targetNumeric: 4,
    sourceData: "Git Repository / Release Note",
    criteria: ">= 4 item (100%) | 1-3 item (50%) | 0 item (0%)",
    values: [4, 4, 5, 4, 5, 6, 4, 5, 3, 4, 4, 5],
    achievements: [100, 100, 100, 100, 100, 100, 100, 100, 50, 100, 100, 100],
  },
];

export function buildMockPerformanceDataset(year = 2026): PerformanceDataset {
  const periods = buildPeriods(year);

  const kpis: PerformanceKpiRow[] = MOCK_SEEDS.map((seed) => {
    const monthly: Record<string, KpiMonthlyPoint> = {};
    periods.forEach((p, idx) => {
      const raw = seed.values[idx] ?? null;
      const ach = seed.achievements[idx] ?? null;
      const fmt = formatValues(seed.unitType, raw);
      monthly[p.key] = {
        periodKey: p.key,
        shortLabel: p.shortLabel,
        label: p.label,
        actualDisplay: fmt.actualDisplay,
        compactDisplay: fmt.compactDisplay,
        numericValue: fmt.numericValue,
        achievementPct: ach,
        status: statusFromAchievement(ach),
      };
    });

    return {
      id: seed.id,
      level: seed.level,
      dept: seed.dept,
      service: seed.service,
      scope: seed.scope,
      metric: seed.metric,
      description: seed.description,
      target: seed.target,
      weight: seed.weight,
      unitType: seed.unitType,
      direction: seed.direction,
      targetNumeric: seed.targetNumeric,
      sourceData: seed.sourceData,
      criteria: seed.criteria,
      periodMeasurement: "Monthly",
      monthly,
    };
  });

  return {
    isMockData: true,
    year,
    periods,
    latestPeriodKey: periods[periods.length - 1]!.key,
    units: [],
    kpis,
  };
}

function mapDeptToLiveUnit(
  liveUnits: PerformanceUnitItem[],
  level: "L1" | "L2",
  mockDept: string
): string {
  const levelUnits = liveUnits.filter((u) => u.level.toUpperCase() === level);
  if (levelUnits.length === 0) return mockDept;

  const upper = mockDept.toUpperCase();
  const exact = levelUnits.find(
    (u) =>
      u.code.toUpperCase() === upper || u.name.toUpperCase().includes(upper)
  );
  if (exact) return exact.name;

  if (level === "L1") {
    return (
      levelUnits.find((u) => u.code.toUpperCase().includes("NSOC"))?.name ??
      levelUnits[0]!.name
    );
  }

  if (upper.includes("NIM") || upper.includes("NOIM")) {
    return (
      levelUnits.find(
        (u) =>
          u.code.toUpperCase().includes("NIM") ||
          u.name.toUpperCase().includes("NIM")
      )?.name ?? levelUnits[0]!.name
    );
  }

  if (upper.includes("SIM")) {
    return (
      levelUnits.find(
        (u) =>
          u.code.toUpperCase().includes("SIM") ||
          u.name.toUpperCase().includes("SIM")
      )?.name ?? levelUnits[0]!.name
    );
  }

  return (
    levelUnits.find(
      (u) =>
        u.code.toUpperCase().includes("MENE") ||
        u.name.toUpperCase().includes("MENE")
    )?.name ?? levelUnits[levelUnits.length - 1]!.name
  );
}

/**
 * Membangun dataset Performance Bulanan mock yang dipetakan ke daftar Unit
 * asli dari PostgreSQL (/units) sehingga tampilan presentasi 100% sinkron.
 */
export function buildMockPerformanceDatasetForUnits(
  liveUnits: PerformanceUnitItem[],
  year = 2026
): PerformanceDataset {
  const base = buildMockPerformanceDataset(year);
  if (liveUnits.length === 0) return base;

  return {
    ...base,
    units: liveUnits,
    kpis: base.kpis.map((kpi) => ({
      ...kpi,
      dept: mapDeptToLiveUnit(liveUnits, kpi.level, kpi.dept),
    })),
  };
}
