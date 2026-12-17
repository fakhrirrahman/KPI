import "dotenv/config";
import { hashPassword } from "@/lib/auth/password";
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_CODES,
  DEFAULT_ROLES,
  SUPERADMIN_ROLE_CODE,
} from "@/lib/auth/permissions";
import { db } from "@/lib/db/prisma";
import {
  summarizeScoringScheme,
  type ScoringSchemeRule,
} from "@/lib/kpi/scoring";

const DEFAULT_UNIT_GROUPS = [
  { code: "L1_NSOC", name: "L1 NSOC", inTotalScore: true, sortOrder: 1 },
  { code: "L2_NOC", name: "L2 NOC", inTotalScore: true, sortOrder: 2 },
  { code: "L2_SOC", name: "L2 SOC", inTotalScore: true, sortOrder: 3 },
  { code: "L2_MENE", name: "L2 MENE", inTotalScore: true, sortOrder: 4 },
  { code: "SUPPORTING", name: "Supporting", inTotalScore: false, sortOrder: 5 },
] as const;

const DEFAULT_UNITS = [
  { groupCode: "L1_NSOC", code: "NSOC", name: "L1 NSOC", level: "L1", sortOrder: 1 },
  { groupCode: "L2_NOC", code: "NIM", name: "L2 NIM", level: "L2", sortOrder: 2 },
  { groupCode: "L2_SOC", code: "SIM", name: "L2 SIM", level: "L2", sortOrder: 3 },
  { groupCode: "L2_MENE", code: "MENE", name: "L2 MENE", level: "L2", sortOrder: 4 },
  {
    groupCode: "SUPPORTING",
    code: "SUPPORTING",
    name: "Supporting",
    level: "SUPPORTING",
    sortOrder: 5,
  },
] as const;

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const DEFAULT_DEMO_USERS = [
  {
    email: "admin@kpi.local",
    username: "admin",
    name: "Admin NSOC",
    roleCode: DEFAULT_ROLE_CODES.ADMIN,
    unitCode: null,
  },
  {
    email: "unit.nsoc@kpi.local",
    username: "unit.nsoc",
    name: "Operator L1 NSOC",
    roleCode: DEFAULT_ROLE_CODES.UNIT,
    unitCode: "NSOC",
  },
  {
    email: "unit.nim@kpi.local",
    username: "unit.nim",
    name: "Operator L2 NIM",
    roleCode: DEFAULT_ROLE_CODES.UNIT,
    unitCode: "NIM",
  },
  {
    email: "unit.sim@kpi.local",
    username: "unit.sim",
    name: "Operator L2 SIM",
    roleCode: DEFAULT_ROLE_CODES.UNIT,
    unitCode: "SIM",
  },
  {
    email: "unit.mene@kpi.local",
    username: "unit.mene",
    name: "Operator L2 MENE",
    roleCode: DEFAULT_ROLE_CODES.UNIT,
    unitCode: "MENE",
  },
  {
    email: "unit.supporting@kpi.local",
    username: "unit.supporting",
    name: "Operator Supporting",
    roleCode: DEFAULT_ROLE_CODES.UNIT,
    unitCode: "SUPPORTING",
  },
] as const;

interface SeedScoringTier {
  label: string;
  operator: string;
  minValue: number | null;
  maxValue: number | null;
  matchText: string | null;
  scoreRatio: number;
  achievementStatus: string;
  sortOrder: number;
}

interface SeedScoringScheme {
  code: string;
  name: string;
  description: string;
  valueType: string;
  direction: string;
  unitLabel: string | null;
  sortOrder: number;
  tiers: SeedScoringTier[];
}

const DEFAULT_SCORING_SCHEMES: SeedScoringScheme[] = [
  {
    code: "DELIVERY_3_TIER",
    name: "Ketepatan Delivery & Report (3 Tier)",
    description:
      "Digunakan untuk KPI pelaporan harian, bulanan, dan handover operasional.",
    valueType: "COMPLIANCE",
    direction: "EXACT",
    unitLabel: null,
    sortOrder: 1,
    tiers: [
      {
        label: "On Time",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "On Time",
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "Late 1-2",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "Late 1-2",
        scoreRatio: 0.5,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "Late >2",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "Late >2",
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 3,
      },
    ],
  },
  {
    code: "DELIVERY_4_TIER",
    name: "Ketepatan Project Management (4 Tier)",
    description:
      "Skema 4 tingkat untuk deliverable proyek dan milestone terjadwal (100% / 67% / 33% / 0%).",
    valueType: "COMPLIANCE",
    direction: "EXACT",
    unitLabel: null,
    sortOrder: 2,
    tiers: [
      {
        label: "On Time",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "On Time",
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "Late 1-2",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "Late 1-2",
        scoreRatio: 0.67,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "Late 3-4",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "Late 3-4",
        scoreRatio: 0.33,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 3,
      },
      {
        label: "Late >4",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "Late >4",
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 4,
      },
    ],
  },
  {
    code: "BINARY_24X7",
    name: "Compliance 24x7 / Zero Error (Biner)",
    description:
      "Penilaian penuh 100% jika memenuhi standar operasional 24x7 atau 0 human error, dan 0% jika melanggar.",
    valueType: "COMPLIANCE",
    direction: "EXACT",
    unitLabel: null,
    sortOrder: 3,
    tiers: [
      {
        label: "24x7 / 0 Error",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "24x7",
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "Tidak Memenuhi",
        operator: "OPTION",
        minValue: null,
        maxValue: null,
        matchText: "Tidak Memenuhi",
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 2,
      },
    ],
  },
  {
    code: "MTTO_MIN_10_15",
    name: "MTTO Durasi Menit (<=10 / 11-15 / >15)",
    description: "Mean Time To Open tiket insiden jaringan L1 (semakin cepat semakin baik).",
    valueType: "DURATION_MIN",
    direction: "LOWER_BETTER",
    unitLabel: "Menit",
    sortOrder: 4,
    tiers: [
      {
        label: "<= 10 Menit",
        operator: "LTE",
        minValue: null,
        maxValue: 10,
        matchText: null,
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "11 - 15 Menit",
        operator: "BETWEEN",
        minValue: 10.01,
        maxValue: 15,
        matchText: null,
        scoreRatio: 0.5,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "> 15 Menit",
        operator: "GT",
        minValue: 15,
        maxValue: null,
        matchText: null,
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 3,
      },
    ],
  },
  {
    code: "MTTD_MIN_20_25",
    name: "MTTD Durasi Menit (<=20 / 21-25 / >25)",
    description: "Mean Time To Demarcate & Broadcast tiket gangguan prioritas.",
    valueType: "DURATION_MIN",
    direction: "LOWER_BETTER",
    unitLabel: "Menit",
    sortOrder: 5,
    tiers: [
      {
        label: "<= 20 Menit",
        operator: "LTE",
        minValue: null,
        maxValue: 20,
        matchText: null,
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "21 - 25 Menit",
        operator: "BETWEEN",
        minValue: 20.01,
        maxValue: 25,
        matchText: null,
        scoreRatio: 0.5,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "> 25 Menit",
        operator: "GT",
        minValue: 25,
        maxValue: null,
        matchText: null,
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 3,
      },
    ],
  },
  {
    code: "MTTC_MIN_60_120",
    name: "MTTC Durasi Menit (<=60 / 61-120 / >120)",
    description: "Mean Time To Contain / isolasi dampak gangguan layanan.",
    valueType: "DURATION_MIN",
    direction: "LOWER_BETTER",
    unitLabel: "Menit",
    sortOrder: 6,
    tiers: [
      {
        label: "<= 60 Menit",
        operator: "LTE",
        minValue: null,
        maxValue: 60,
        matchText: null,
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "61 - 120 Menit",
        operator: "BETWEEN",
        minValue: 60.01,
        maxValue: 120,
        matchText: null,
        scoreRatio: 0.5,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "> 120 Menit",
        operator: "GT",
        minValue: 120,
        maxValue: null,
        matchText: null,
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 3,
      },
    ],
  },
  {
    code: "MTTR_HR_8_12",
    name: "MTTR Durasi Jam (<8 / 8-12 / >12 Jam)",
    description: "Mean Time To Resolve insiden jaringan Major / Backbone pada lini L2.",
    valueType: "DURATION_HR",
    direction: "LOWER_BETTER",
    unitLabel: "Jam",
    sortOrder: 7,
    tiers: [
      {
        label: "< 8 Jam",
        operator: "LT",
        minValue: null,
        maxValue: 8,
        matchText: null,
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "8 - 12 Jam",
        operator: "BETWEEN",
        minValue: 8,
        maxValue: 12,
        matchText: null,
        scoreRatio: 0.5,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "> 12 Jam",
        operator: "GT",
        minValue: 12,
        maxValue: null,
        matchText: null,
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 3,
      },
    ],
  },
  {
    code: "SLA_PCT_97_4T",
    name: "Pencapaian SLA Persentase (>=97% / 91-96% / 85-90%)",
    description:
      "Standar pencapaian SLA penyelesaian tiket, CRQ, dan kepatuhan layanan.",
    valueType: "PERCENTAGE",
    direction: "HIGHER_BETTER",
    unitLabel: "%",
    sortOrder: 8,
    tiers: [
      {
        label: ">= 97%",
        operator: "GTE",
        minValue: 97,
        maxValue: null,
        matchText: null,
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "91% - 96.99%",
        operator: "BETWEEN",
        minValue: 91,
        maxValue: 96.99,
        matchText: null,
        scoreRatio: 0.5,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "85% - 90.99%",
        operator: "BETWEEN",
        minValue: 85,
        maxValue: 90.99,
        matchText: null,
        scoreRatio: 0.25,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 3,
      },
      {
        label: "< 85%",
        operator: "LT",
        minValue: null,
        maxValue: 85,
        matchText: null,
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 4,
      },
    ],
  },
  {
    code: "RCA_PCT_85_4T",
    name: "RCA & Problem Closure (>=85% / 80-84% / 75-79%)",
    description:
      "Skema 4 tingkat untuk ketepatan Root Cause Analysis (RCA) dan optimasi.",
    valueType: "PERCENTAGE",
    direction: "HIGHER_BETTER",
    unitLabel: "%",
    sortOrder: 9,
    tiers: [
      {
        label: ">= 85%",
        operator: "GTE",
        minValue: 85,
        maxValue: null,
        matchText: null,
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "80% - 84.99%",
        operator: "BETWEEN",
        minValue: 80,
        maxValue: 84.99,
        matchText: null,
        scoreRatio: 0.67,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "75% - 79.99%",
        operator: "BETWEEN",
        minValue: 75,
        maxValue: 79.99,
        matchText: null,
        scoreRatio: 0.33,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 3,
      },
      {
        label: "< 75%",
        operator: "LT",
        minValue: null,
        maxValue: 75,
        matchText: null,
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 4,
      },
    ],
  },
  {
    code: "COUNT_DELIVERABLE_4",
    name: "Target Deliverable Otomasi (>=4 / 1-3 / 0)",
    description:
      "Target jumlah skrip otomasi, improvement, atau knowledge base per periode.",
    valueType: "COUNT",
    direction: "HIGHER_BETTER",
    unitLabel: "Item",
    sortOrder: 10,
    tiers: [
      {
        label: ">= 4 Item",
        operator: "GTE",
        minValue: 4,
        maxValue: null,
        matchText: null,
        scoreRatio: 1,
        achievementStatus: "ACHIEVED",
        sortOrder: 1,
      },
      {
        label: "1 - 3 Item",
        operator: "BETWEEN",
        minValue: 1,
        maxValue: 3,
        matchText: null,
        scoreRatio: 0.5,
        achievementStatus: "ON_PROGRESS",
        sortOrder: 2,
      },
      {
        label: "0 Item",
        operator: "LTE",
        minValue: null,
        maxValue: 0,
        matchText: null,
        scoreRatio: 0,
        achievementStatus: "NOT_ACHIEVED",
        sortOrder: 3,
      },
    ],
  },
];

interface SeedKpiDefinition {
  unitCode: string;
  schemeCode: string;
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

const DEFAULT_KPI_DEFINITIONS: SeedKpiDefinition[] = [
  /* ===================== L1 NSOC (Total weight = 100) ===================== */
  {
    unitCode: "NSOC",
    schemeCode: "BINARY_24X7",
    code: "NSOC-L1-01",
    service: "L1 Network Management",
    scope: "Event Management",
    metric: "Operational NOC Event Management Service Delivery 24x7",
    description:
      "Operasional NOC 24x7 tanpa jeda shift dengan pemantauan alarm jaringan secara cepat dan akurat.",
    target: "24x7",
    periodMeasurement: "Monthly",
    sourceData: "INAP / Ticketing System",
    weight: 15,
    sortOrder: 1,
  },
  {
    unitCode: "NSOC",
    schemeCode: "MTTO_MIN_10_15",
    code: "NSOC-L1-02",
    service: "L1 Network Management",
    scope: "Alarm Monitoring & Ticketing",
    metric: "MTTO (Mean Time To Open) Event Ticket",
    description:
      "Rata-rata waktu pembukaan tiket gangguan jaringan sejak alarm muncul di sistem monitoring INAP.",
    target: "<= 10 Menit",
    periodMeasurement: "Monthly",
    sourceData: "INAP / Ticketing System",
    weight: 25,
    sortOrder: 2,
  },
  {
    unitCode: "NSOC",
    schemeCode: "SLA_PCT_97_4T",
    code: "NSOC-L1-03",
    service: "L1 Network Management",
    scope: "Ticket Lifecycle",
    metric: "Closing Ticket Network Event",
    description:
      "Persentase tiket event jaringan yang ditutup sesuai prosedur terhadap seluruh tiket terbit.",
    target: ">= 97%",
    periodMeasurement: "Monthly",
    sourceData: "Ticketing System",
    weight: 20,
    sortOrder: 3,
  },
  {
    unitCode: "NSOC",
    schemeCode: "MTTD_MIN_20_25",
    code: "NSOC-L1-04",
    service: "L1 Network Complaint Management",
    scope: "Incident Dispatch & Demarcation",
    metric: "MTTD (Mean Time To Demarcate) Tiket Gangguan",
    description:
      "Rata-rata waktu demarkasi dan eskalasi tiket gangguan prioritas ke tim L2 / regional.",
    target: "<= 20 Menit",
    periodMeasurement: "Monthly",
    sourceData: "Ticketing System",
    weight: 20,
    sortOrder: 4,
  },
  {
    unitCode: "NSOC",
    schemeCode: "RCA_PCT_85_4T",
    code: "NSOC-L1-05",
    service: "L1 Network Complaint Management",
    scope: "B2C & B2B Complaint Handling",
    metric: "Validation Rate RCA Customer Complaint",
    description:
      "Tingkat validasi Root Cause Analysis komplain pelanggan dibandingkan temuan regional.",
    target: ">= 85%",
    periodMeasurement: "Monthly",
    sourceData: "Evita / Ticketing System",
    weight: 10,
    sortOrder: 5,
  },
  {
    unitCode: "NSOC",
    schemeCode: "DELIVERY_3_TIER",
    code: "NSOC-L1-06",
    service: "L1 Network Management",
    scope: "Shift Handover & Daily Report",
    metric: "On Time Delivery NOC Event Shift Report",
    description:
      "Ketepatan penyerahan laporan rekap insiden dan handover shift operasional harian.",
    target: "On Time",
    periodMeasurement: "Per Shift",
    sourceData: "Report Release",
    weight: 10,
    sortOrder: 6,
  },

  /* ===================== L2 NIM (Total weight = 100) ===================== */
  {
    unitCode: "NIM",
    schemeCode: "MTTD_MIN_20_25",
    code: "NIM-L2-01",
    service: "L2 Network Incident Management",
    scope: "Incident Demarcation",
    metric: "MTTD & Broadcast Response Time L2",
    description:
      "Rata-rata waktu demarkasi insiden L2 dan broadcast awal ke stakeholder operasional.",
    target: "<= 20 Menit",
    periodMeasurement: "Monthly",
    sourceData: "INAP / Ticketing System",
    weight: 25,
    sortOrder: 1,
  },
  {
    unitCode: "NIM",
    schemeCode: "SLA_PCT_97_4T",
    code: "NIM-L2-02",
    service: "L2 Network Incident Management",
    scope: "Major Incident Resolution",
    metric: "On Time Network Incident Resolution (OTR)",
    description:
      "Persentase penyelesaian insiden jaringan L2 tepat waktu sesuai SLA Critical/Major/Minor.",
    target: ">= 97%",
    periodMeasurement: "Monthly",
    sourceData: "INAP / iNEOM",
    weight: 30,
    sortOrder: 2,
  },
  {
    unitCode: "NIM",
    schemeCode: "MTTR_HR_8_12",
    code: "NIM-L2-03",
    service: "L2 Network Incident Management",
    scope: "Backbone & Core Restoration",
    metric: "MTTR Network Major Incident",
    description:
      "Rata-rata waktu pemulihan total gangguan jaringan major pada lini penyelesaian L2.",
    target: "< 8 Jam",
    periodMeasurement: "Monthly",
    sourceData: "INAP / iNEOM",
    weight: 25,
    sortOrder: 3,
  },
  {
    unitCode: "NIM",
    schemeCode: "RCA_PCT_85_4T",
    code: "NIM-L2-04",
    service: "Problem Management L2",
    scope: "Root Cause Analysis",
    metric: "Ketepatan Penyelesaian RCA Major Incident",
    description:
      "Persentase dokumen RCA major incident yang diserahkan dan disetujui tepat waktu.",
    target: ">= 85%",
    periodMeasurement: "Monthly",
    sourceData: "Evita / Ticketing System",
    weight: 20,
    sortOrder: 4,
  },

  /* ===================== L2 SIM (Total weight = 100) ===================== */
  {
    unitCode: "SIM",
    schemeCode: "SLA_PCT_97_4T",
    code: "SIM-L2-01",
    service: "L2 Service Incident Management",
    scope: "Core & Digital Restoration",
    metric: "SLA Restorasi Layanan Core & Digital L2",
    description:
      "Pencapaian SLA pemulihan layanan suara, data, dan digital yang dieskalasi dari L1.",
    target: ">= 97%",
    periodMeasurement: "Monthly",
    sourceData: "Ticketing System",
    weight: 40,
    sortOrder: 1,
  },
  {
    unitCode: "SIM",
    schemeCode: "MTTC_MIN_60_120",
    code: "SIM-L2-02",
    service: "L2 Service Incident Management",
    scope: "Incident Containment",
    metric: "MTTC (Mean Time To Contain) Service Degradation",
    description:
      "Kecepatan isolasi dampak layanan untuk mencegah meluasnya gangguan pelanggan.",
    target: "<= 60 Menit",
    periodMeasurement: "Monthly",
    sourceData: "INAP / Evita",
    weight: 35,
    sortOrder: 2,
  },
  {
    unitCode: "SIM",
    schemeCode: "BINARY_24X7",
    code: "SIM-L2-03",
    service: "L2 Network Operation Infrastructure",
    scope: "Monitoring Platform Availability",
    metric: "Kesiapan Sistem Monitoring Layanan 24x7",
    description:
      "Ketersediaan operasional sistem monitoring NMS/INAP tanpa downtime tidak terencana.",
    target: "24x7",
    periodMeasurement: "Monthly",
    sourceData: "INAP / Platform Health",
    weight: 25,
    sortOrder: 3,
  },

  /* ===================== L2 MENE (Total weight = 100) ===================== */
  {
    unitCode: "MENE",
    schemeCode: "RCA_PCT_85_4T",
    code: "MENE-L2-01",
    service: "MENE - RAN Optimization",
    scope: "Radio Access Performance",
    metric: "Closure Rekomendasi Optimasi RAN Bulanan",
    description:
      "Persentase penyelesaian rekomendasi optimasi sel dan degradasi radio access network.",
    target: ">= 85%",
    periodMeasurement: "Monthly",
    sourceData: "iNEOM / Evita",
    weight: 35,
    sortOrder: 1,
  },
  {
    unitCode: "MENE",
    schemeCode: "MTTR_HR_8_12",
    code: "MENE-L2-02",
    service: "MENE - Fixed Broadband & Transport",
    scope: "OLT & Backbone Restoration",
    metric: "MTTR Gangguan OLT & Backbone FBB",
    description:
      "Rata-rata durasi pemulihan insiden perangkat OLT dan transmisi Fixed Broadband.",
    target: "< 8 Jam",
    periodMeasurement: "Monthly",
    sourceData: "IPDM / Ticketing System",
    weight: 35,
    sortOrder: 2,
  },
  {
    unitCode: "MENE",
    schemeCode: "DELIVERY_3_TIER",
    code: "MENE-L2-03",
    service: "MENE - IREG Operations",
    scope: "Regional Escalation & Integration",
    metric: "Ketepatan Laporan Integrasi & Eskalasi Regional",
    description:
      "Pengiriman laporan bulanan integrasi dan koordinasi tindak lanjut gangguan antar regional.",
    target: "On Time",
    periodMeasurement: "Monthly",
    sourceData: "Report Release / iNEOM",
    weight: 30,
    sortOrder: 3,
  },

  /* ===================== SUPPORTING (Total weight = 100) ===================== */
  {
    unitCode: "SUPPORTING",
    schemeCode: "DELIVERY_4_TIER",
    code: "SUP-01",
    service: "Service Support & PMO",
    scope: "Project Delivery",
    metric: "Ketepatan Deliverable Project Support & PMO",
    description:
      "Kepatuhan penyelesaian dokumentasi, koordinasi vendor, dan milestone proyek NSOC.",
    target: "On Time",
    periodMeasurement: "Monthly",
    sourceData: "Report Release",
    weight: 40,
    sortOrder: 1,
  },
  {
    unitCode: "SUPPORTING",
    schemeCode: "COUNT_DELIVERABLE_4",
    code: "SUP-02",
    service: "NSOC Automation & Tooling",
    scope: "Workflow Automation",
    metric: "Deliverable Skrip Otomasi & Integrasi Dashboard",
    description:
      "Jumlah inisiatif otomasi alarm, auto-ticketing, atau dashboard operasional yang dirilis.",
    target: ">= 4 Item",
    periodMeasurement: "Quarter",
    sourceData: "Git Repository / Release Note",
    weight: 35,
    sortOrder: 2,
  },
  {
    unitCode: "SUPPORTING",
    schemeCode: "BINARY_24X7",
    code: "SUP-03",
    service: "Operational Quality & Change",
    scope: "Zero Human Error",
    metric: "Zero Human Error pada Eksekusi Change & Support",
    description:
      "Tidak ada gangguan operasional akibat kesalahan prosedur eksekusi perubahan.",
    target: "24x7 / 0 Error",
    periodMeasurement: "Monthly",
    sourceData: "Audit Change / INAP",
    weight: 25,
    sortOrder: 3,
  },
];

async function seedPermissions(): Promise<Map<string, number>> {
  const existing = await db.orm.public.Permission.all();
  const byCode = new Map(existing.map((p) => [p.code, p.id]));
  let createdCount = 0;

  for (const def of DEFAULT_PERMISSIONS) {
    if (byCode.has(def.code)) continue;

    const created = await db.orm.public.Permission.create({
      code: def.code,
      resource: def.resource,
      action: def.action,
      description: def.description,
    });
    byCode.set(created.code, created.id);
    createdCount++;
  }

  console.log(
    `Permissions ready: ${byCode.size} total (${createdCount} newly created).`
  );
  return byCode;
}

async function seedRoles(
  permissionIdByCode: Map<string, number>
): Promise<Map<string, number>> {
  const existingRoles = await db.orm.public.Role.include("permissions").all();
  const roleByCode = new Map(existingRoles.map((r) => [r.code, r]));
  const roleIdByCode = new Map<string, number>();

  for (const def of DEFAULT_ROLES) {
    let roleId: number;
    let existingPermIds = new Set<number>();

    const existing = roleByCode.get(def.code);
    if (existing) {
      roleId = existing.id;
      existingPermIds = new Set(existing.permissions.map((rp) => rp.permissionId));
    } else {
      const created = await db.orm.public.Role.create({
        code: def.code,
        name: def.name,
        description: def.description,
        isSystem: def.isSystem,
      });
      roleId = created.id;
      console.log(`Created default role: ${def.code}`);
    }

    roleIdByCode.set(def.code, roleId);

    for (const permCode of def.permissions) {
      const permissionId = permissionIdByCode.get(permCode);
      if (!permissionId || existingPermIds.has(permissionId)) continue;

      await db.orm.public.RolePermission.create({
        roleId,
        permissionId,
      });
      existingPermIds.add(permissionId);
    }
  }

  console.log(`Roles ready: ${roleIdByCode.size} default roles synced.`);
  return roleIdByCode;
}

async function seedSuperadmin(superadminRoleId: number): Promise<number> {
  const email = (process.env.SEED_SUPERADMIN_EMAIL || "superadmin@kpi.local")
    .trim()
    .toLowerCase();
  const username = (
    process.env.SEED_SUPERADMIN_USERNAME || "superadmin"
  ).trim();
  const name = (process.env.SEED_SUPERADMIN_NAME || "Super Admin").trim();
  const password = process.env.SEED_SUPERADMIN_PASSWORD || "ChangeMe123!";

  const existingByEmail = await db.orm.public.User.where({ email })
    .include("roles")
    .first();
  const existing =
    existingByEmail ??
    (await db.orm.public.User.where({ username }).include("roles").first());

  const passwordHash = await hashPassword(password);

  if (existing) {
    await db.orm.public.User.where({ id: existing.id }).update({
      email,
      username,
      name,
      passwordHash,
      isActive: true,
    });

    const hasSuperadminRole = existing.roles.some(
      (ur) => ur.roleId === superadminRoleId && ur.unitId === null
    );
    if (!hasSuperadminRole) {
      await db.orm.public.UserRole.create({
        userId: existing.id,
        roleId: superadminRoleId,
        unitId: null,
      });
    }

    console.log(`Synced SUPERADMIN account: ${email} (username: ${username})`);
    return existing.id;
  }

  const created = await db.orm.public.User.create({
    email,
    username,
    name,
    passwordHash,
    isActive: true,
  });

  await db.orm.public.UserRole.create({
    userId: created.id,
    roleId: superadminRoleId,
    unitId: null,
  });

  console.log(`Created SUPERADMIN account: ${email} (username: ${username})`);
  return created.id;
}

async function seedUnitGroupsAndUnits(): Promise<Map<string, number>> {
  const existingGroups = await db.orm.public.UnitGroup.all();
  const groupIdByCode = new Map(existingGroups.map((g) => [g.code, g.id]));
  let createdGroups = 0;

  for (const def of DEFAULT_UNIT_GROUPS) {
    if (groupIdByCode.has(def.code)) continue;

    const created = await db.orm.public.UnitGroup.create({
      code: def.code,
      name: def.name,
      inTotalScore: def.inTotalScore,
      sortOrder: def.sortOrder,
      isActive: true,
    });
    groupIdByCode.set(created.code, created.id);
    createdGroups++;
  }

  const existingUnits = await db.orm.public.Unit.all();
  const unitIdByCode = new Map(existingUnits.map((u) => [u.code, u.id]));
  let createdUnits = 0;

  for (const def of DEFAULT_UNITS) {
    if (unitIdByCode.has(def.code)) continue;
    const unitGroupId = groupIdByCode.get(def.groupCode);
    if (!unitGroupId) continue;

    const created = await db.orm.public.Unit.create({
      unitGroupId,
      code: def.code,
      name: def.name,
      level: def.level,
      sortOrder: def.sortOrder,
      isActive: true,
    });
    unitIdByCode.set(created.code, created.id);
    createdUnits++;
  }

  console.log(
    `UnitGroups ready: ${groupIdByCode.size} (${createdGroups} created); Units ready: ${unitIdByCode.size} (${createdUnits} created).`
  );
  return unitIdByCode;
}

async function seedDemoUsers(
  roleIdByCode: Map<string, number>,
  unitIdByCode: Map<string, number>
) {
  const defaultPassword = process.env.SEED_SUPERADMIN_PASSWORD || "ChangeMe123!";
  const passwordHash = await hashPassword(defaultPassword);
  let createdCount = 0;

  for (const def of DEFAULT_DEMO_USERS) {
    const roleId = roleIdByCode.get(def.roleCode);
    if (!roleId) continue;
    const unitId = def.unitCode ? (unitIdByCode.get(def.unitCode) ?? null) : null;

    const existing = await db.orm.public.User.where({ email: def.email })
      .include("roles")
      .first();

    if (existing) {
      const hasAssignment = existing.roles.some(
        (ur) => ur.roleId === roleId && ur.unitId === unitId
      );
      if (!hasAssignment) {
        await db.orm.public.UserRole.create({
          userId: existing.id,
          roleId,
          unitId,
        });
      }
      continue;
    }

    const created = await db.orm.public.User.create({
      email: def.email,
      username: def.username,
      name: def.name,
      passwordHash,
      isActive: true,
    });

    await db.orm.public.UserRole.create({
      userId: created.id,
      roleId,
      unitId,
    });
    createdCount++;
  }

  console.log(
    `Unit & Admin users ready: ${DEFAULT_DEMO_USERS.length} total (${createdCount} newly created, password: ${defaultPassword}).`
  );
}

async function seedPeriods(): Promise<Array<{ id: number; year: number; month: number }>> {
  const year = new Date().getFullYear();
  const existing = await db.orm.public.Period.where({ year }).all();
  const byMonth = new Map(existing.map((p) => [p.month, p]));
  let createdCount = 0;

  for (let month = 1; month <= 12; month++) {
    if (byMonth.has(month)) continue;

    const monthName = MONTH_NAMES_ID[month - 1] ?? `Bulan ${month}`;
    const created = await db.orm.public.Period.create({
      year,
      month,
      label: `${monthName} ${year}`,
      status: "OPEN",
    });
    byMonth.set(month, created);
    createdCount++;
  }

  console.log(
    `Periods ready for ${year}: 12 total (${createdCount} newly created).`
  );

  return Array.from(byMonth.values())
    .sort((a, b) => a.month - b.month)
    .map((p) => ({ id: p.id, year: p.year, month: p.month }));
}

async function seedScoringSchemes(): Promise<Map<string, ScoringSchemeRule>> {
  const existing = await db.orm.public.ScoringScheme.include("tiers").all();
  const byCode = new Map(existing.map((s) => [s.code.toUpperCase(), s]));
  const result = new Map<string, ScoringSchemeRule>();
  let createdCount = 0;

  for (const def of DEFAULT_SCORING_SCHEMES) {
    const existingScheme = byCode.get(def.code);
    if (existingScheme) {
      result.set(def.code, {
        id: existingScheme.id,
        code: existingScheme.code,
        name: existingScheme.name,
        valueType: existingScheme.valueType,
        direction: existingScheme.direction,
        unitLabel: existingScheme.unitLabel,
        tiers: existingScheme.tiers,
      });
      continue;
    }

    const created = await db.orm.public.ScoringScheme.create({
      code: def.code,
      name: def.name,
      description: def.description,
      valueType: def.valueType,
      direction: def.direction,
      unitLabel: def.unitLabel,
      isActive: true,
      sortOrder: def.sortOrder,
    });

    const createdTiers = [];
    for (const tier of def.tiers) {
      const t = await db.orm.public.ScoringTier.create({
        scoringSchemeId: created.id,
        label: tier.label,
        operator: tier.operator,
        minValue: tier.minValue,
        maxValue: tier.maxValue,
        matchText: tier.matchText,
        scoreRatio: tier.scoreRatio,
        achievementStatus: tier.achievementStatus,
        sortOrder: tier.sortOrder,
      });
      createdTiers.push(t);
    }

    result.set(def.code, {
      id: created.id,
      code: created.code,
      name: created.name,
      valueType: created.valueType,
      direction: created.direction,
      unitLabel: created.unitLabel,
      tiers: createdTiers,
    });
    createdCount++;
  }

  console.log(
    `ScoringSchemes ready: ${result.size} total (${createdCount} newly created).`
  );
  return result;
}

async function seedKpiDefinitions(
  unitIdByCode: Map<string, number>,
  schemeByCode: Map<string, ScoringSchemeRule>
) {
  const existingDefs = await db.orm.public.KpiDefinition.all();
  const defByCode = new Map(existingDefs.map((d) => [d.code.toUpperCase(), d]));

  let createdDefs = 0;

  for (const def of DEFAULT_KPI_DEFINITIONS) {
    const unitId = unitIdByCode.get(def.unitCode);
    const scheme = schemeByCode.get(def.schemeCode);
    if (!unitId || !scheme) continue;

    const existingDef = defByCode.get(def.code.toUpperCase());

    if (existingDef) {
      if (existingDef.scoringSchemeId === null) {
        await db.orm.public.KpiDefinition.where({ id: existingDef.id }).update({
          scoringSchemeId: scheme.id,
          periodMeasurement: def.periodMeasurement,
          sourceData: def.sourceData,
          scoringCriteria: summarizeScoringScheme(scheme),
        });
      }
      continue;
    }

    await db.orm.public.KpiDefinition.create({
      unitId,
      scoringSchemeId: scheme.id,
      code: def.code.toUpperCase(),
      service: def.service,
      scope: def.scope,
      metric: def.metric,
      description: def.description,
      target: def.target,
      periodMeasurement: def.periodMeasurement,
      sourceData: def.sourceData,
      weight: def.weight,
      scoringCriteria: summarizeScoringScheme(scheme),
      sortOrder: def.sortOrder,
      isActive: true,
    });
    createdDefs++;
  }

  console.log(
    `KpiDefinitions ready: ${DEFAULT_KPI_DEFINITIONS.length} total (${createdDefs} newly created). KpiEntry dibiarkan kosong untuk input aktual.`
  );
}

async function main() {
  try {
    const permissionIdByCode = await seedPermissions();
    const roleIdByCode = await seedRoles(permissionIdByCode);

    const superadminRoleId = roleIdByCode.get(SUPERADMIN_ROLE_CODE);
    if (!superadminRoleId) {
      throw new Error("Superadmin role was not initialized.");
    }

    await seedSuperadmin(superadminRoleId);
    const unitIdByCode = await seedUnitGroupsAndUnits();
    await seedDemoUsers(roleIdByCode, unitIdByCode);
    await seedPeriods();
    const schemeByCode = await seedScoringSchemes();
    await seedKpiDefinitions(unitIdByCode, schemeByCode);

    console.log("Database seeding completed successfully.");
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Failed to run database seed:", error);
  process.exit(1);
});
