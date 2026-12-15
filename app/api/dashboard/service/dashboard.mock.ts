import type {
  DashboardPeriodOption,
  DashboardStatusMix,
  DashboardSummaryOptions,
  DashboardSummaryResponse,
  DashboardWatchlistItem,
  MonthlyTrendPoint,
} from "@/app/api/dashboard/service/dashboard.service";
import { roundScore, type DashboardScoreSummary } from "@/lib/kpi/scoring";

const MONTHS_ID = [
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
] as const;

interface MockMonthSnapshot {
  periodId: number;
  year: number;
  month: number;
  label: string;
  shortLabel: string;
  status: "OPEN" | "LOCKED";
  totalScore: number;
  l1Score: number;
  l2Score: number;
  supportingScore: number;
  units: Array<{
    unitId: number;
    unitCode: string;
    unitName: string;
    unitLevel: string;
    unitGroupId: number;
    groupCode: string;
    groupName: string;
    inTotalScore: boolean;
    sortOrder: number;
    totalKpis: number;
    filledKpis: number;
    checkedKpis: number;
    totalWeight: number;
    weightedScore: number;
  }>;
  statusMix: DashboardStatusMix;
  watchlist: DashboardWatchlistItem[];
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function firstDay(year: number, month: number): string {
  return `${year}-${pad2(month)}-01`;
}

function lastDay(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad2(month)}-${pad2(d)}`;
}

function buildMockYear(year: number): MockMonthSnapshot[] {
  const unitTrajectories = {
    nsoc: [93.2, 94.0, 94.6, 95.1, 95.8, 96.2, 95.4, 96.8, 97.1, 96.3, 94.2, 96.4],
    nim: [94.8, 95.2, 95.9, 96.1, 96.8, 97.2, 96.9, 97.6, 98.0, 97.4, 96.1, 97.8],
    sim: [95.4, 96.0, 96.3, 96.8, 97.1, 97.5, 97.0, 97.9, 98.2, 97.6, 96.8, 98.1],
    mene: [89.6, 90.8, 91.4, 92.5, 93.1, 93.8, 92.6, 94.2, 94.8, 93.4, 91.5, 94.6],
    sup: [97.0, 97.5, 98.0, 98.2, 98.5, 98.8, 98.4, 99.0, 99.2, 98.9, 98.5, 99.1],
  };

  return MONTHS_ID.map((m, idx) => {
    const month = idx + 1;
    const periodId = 9000 + month;
    const label = `${m.full} ${year}`;
    const nsoc = unitTrajectories.nsoc[idx]!;
    const nim = unitTrajectories.nim[idx]!;
    const sim = unitTrajectories.sim[idx]!;
    const mene = unitTrajectories.mene[idx]!;
    const sup = unitTrajectories.sup[idx]!;

    const l1Score = roundScore(nsoc);
    const l2Score = roundScore((nim + sim + mene) / 3);
    const totalScore = roundScore((nsoc + nim + sim + mene) / 4);
    const supportingScore = roundScore(sup);
    const isLatest = month === 12;

    const units = [
      {
        unitId: 101,
        unitCode: "NSOC",
        unitName: "L1 NSOC",
        unitLevel: "L1",
        unitGroupId: 1,
        groupCode: "L1_NSOC",
        groupName: "L1 NSOC",
        inTotalScore: true,
        sortOrder: 1,
        totalKpis: 12,
        filledKpis: isLatest ? 11 : 12,
        checkedKpis: isLatest ? 9 : 12,
        totalWeight: 100,
        weightedScore: nsoc,
      },
      {
        unitId: 102,
        unitCode: "NIM",
        unitName: "L2 NIM",
        unitLevel: "L2",
        unitGroupId: 2,
        groupCode: "L2_NOC",
        groupName: "L2 NOC",
        inTotalScore: true,
        sortOrder: 2,
        totalKpis: 10,
        filledKpis: 10,
        checkedKpis: isLatest ? 8 : 10,
        totalWeight: 100,
        weightedScore: nim,
      },
      {
        unitId: 103,
        unitCode: "SIM",
        unitName: "L2 SIM",
        unitLevel: "L2",
        unitGroupId: 3,
        groupCode: "L2_SOC",
        groupName: "L2 SOC",
        inTotalScore: true,
        sortOrder: 3,
        totalKpis: 10,
        filledKpis: 10,
        checkedKpis: isLatest ? 9 : 10,
        totalWeight: 100,
        weightedScore: sim,
      },
      {
        unitId: 104,
        unitCode: "MENE",
        unitName: "L2 MENE",
        unitLevel: "L2",
        unitGroupId: 4,
        groupCode: "L2_MENE",
        groupName: "L2 MENE",
        inTotalScore: true,
        sortOrder: 4,
        totalKpis: 10,
        filledKpis: isLatest ? 9 : 10,
        checkedKpis: isLatest ? 7 : 10,
        totalWeight: 100,
        weightedScore: mene,
      },
      {
        unitId: 105,
        unitCode: "SUPPORTING",
        unitName: "Supporting",
        unitLevel: "SUPPORTING",
        unitGroupId: 5,
        groupCode: "SUPPORTING",
        groupName: "Supporting",
        inTotalScore: false,
        sortOrder: 5,
        totalKpis: 6,
        filledKpis: 6,
        checkedKpis: isLatest ? 5 : 6,
        totalWeight: 100,
        weightedScore: sup,
      },
    ];

    const notAchieved = mene < 93 ? 2 : 1;
    const onProgress = nsoc < 95.5 ? 4 : 3;
    const noData = isLatest ? 2 : 0;
    const totalSlots = units.reduce((sum, u) => sum + u.totalKpis, 0);
    const achieved = totalSlots - notAchieved - onProgress - noData;

    const watchlist: DashboardWatchlistItem[] = [
      {
        entryId: periodId * 100 + 1,
        kpiDefinitionId: 1001,
        code: "L1-002",
        metric: "MTTO (Mean Time to Open) Event Ticket",
        description:
          "Rata-rata waktu pembukaan tiket network sejak alarm muncul (maksimal 5% tiket manual).",
        scoringCriteria: "<= 10 Menit = 100; 11-15 Menit = 70; > 15 Menit = 40",
        service: "L1 Network Management",
        scope: "Event Management",
        target: "<= 10 Menit",
        actualValue: nsoc < 95 ? "12.4 Menit" : "10.8 Menit",
        score: nsoc < 95 ? 70 : 84,
        weight: 20,
        achievementStatus: nsoc < 95 ? "NOT_ACHIEVED" : "ON_PROGRESS",
        remark:
          "Lonjakan alarm flooding pada jam sibuk menyebabkan antrean pembukaan tiket manual.",
        isChecked: !isLatest,
        unitId: 101,
        unitCode: "NSOC",
        unitName: "L1 NSOC",
        unitLevel: "L1",
        periodId,
        periodLabel: label,
      },
      {
        entryId: periodId * 100 + 2,
        kpiDefinitionId: 1002,
        code: "L2-MENE-001",
        metric: "Validation Rate Root Cause Analysis Customer Complaint",
        description:
          "Tingkat validitas analisa akar masalah keluhan pelanggan dibanding temuan regional.",
        scoringCriteria: ">= 85% = 100; 80-84% = 76; 75-79% = 60; < 75% = 40",
        service: "L2 Complaint & Problem Analytics",
        scope: "B2C & B2B Complaint Handling",
        target: ">= 85%",
        actualValue: mene < 93 ? "80.6%" : "83.2%",
        score: mene < 93 ? 72 : 82,
        weight: 25,
        achievementStatus: "NOT_ACHIEVED",
        remark:
          "Diperlukan sinkronisasi ulang kamus RCA antara tim L2 dan regional.",
        isChecked: !isLatest,
        unitId: 104,
        unitCode: "MENE",
        unitName: "L2 MENE",
        unitLevel: "L2",
        periodId,
        periodLabel: label,
      },
      {
        entryId: periodId * 100 + 3,
        kpiDefinitionId: 1003,
        code: "L2-NIM-002",
        metric: "On Time Network Incident Resolution (OTR)",
        description:
          "Persentase ketepatan penyelesaian insiden sesuai SLA MTTR (Critical 4j, Major 8j, Minor 12j).",
        scoringCriteria: ">= 97% = 100; 91-96% = 86; 85-90% = 70; < 85% = 50",
        service: "L2 Network Incident Management",
        scope: "Network Incident Management",
        target: ">= 97%",
        actualValue: "95.2%",
        score: 86,
        weight: 25,
        achievementStatus: "ON_PROGRESS",
        remark:
          "Terdapat kendala akses izin site pada 2 insiden major regional.",
        isChecked: true,
        unitId: 102,
        unitCode: "NIM",
        unitName: "L2 NIM",
        unitLevel: "L2",
        periodId,
        periodLabel: label,
      },
      {
        entryId: periodId * 100 + 4,
        kpiDefinitionId: 1004,
        code: "L2-SIM-003",
        metric: "On Time Service Incident Resolution",
        description:
          "Persentase tiket insiden degradasi layanan B2C yang terselesaikan tepat waktu.",
        scoringCriteria: ">= 97% = 100; 91-96% = 88; 85-90% = 70; < 85% = 50",
        service: "L2 Service Incident Management",
        scope: "Service Delivery (B2C)",
        target: ">= 97%",
        actualValue: "95.8%",
        score: 89,
        weight: 20,
        achievementStatus: "ON_PROGRESS",
        remark: "Menunggu penutupan akhir dari resolver core packet.",
        isChecked: true,
        unitId: 103,
        unitCode: "SIM",
        unitName: "L2 SIM",
        unitLevel: "L2",
        periodId,
        periodLabel: label,
      },
      {
        entryId: periodId * 100 + 5,
        kpiDefinitionId: 1005,
        code: "L1-003",
        metric: "Closing Ticket Network Event",
        description:
          "Persentase tiket network event berstatus closed dibanding seluruh tiket dirilis.",
        scoringCriteria: ">= 97% = 100; 91-96% = 88; 85-90% = 70; < 85% = 50",
        service: "L1 Network Management",
        scope: "Event Management",
        target: ">= 97%",
        actualValue: "96.1%",
        score: 90,
        weight: 20,
        achievementStatus: "ON_PROGRESS",
        remark: "Backlog tiket lintas shift sedang dibersihkan harian.",
        isChecked: false,
        unitId: 101,
        unitCode: "NSOC",
        unitName: "L1 NSOC",
        unitLevel: "L1",
        periodId,
        periodLabel: label,
      },
    ];

    return {
      periodId,
      year,
      month,
      label,
      shortLabel: m.short,
      status: isLatest ? "OPEN" : "LOCKED",
      totalScore,
      l1Score,
      l2Score,
      supportingScore,
      units,
      statusMix: {
        achieved,
        onProgress,
        notAchieved,
        noData,
        measured: achieved + onProgress + notAchieved,
      },
      watchlist,
    };
  });
}

export function buildMockDashboardSummary(
  options?: DashboardSummaryOptions
): DashboardSummaryResponse {
  const year = new Date().getFullYear();
  const allMonths = buildMockYear(year);

  let matched = allMonths;
  let startDate = firstDay(year, 1);
  let endDate = lastDay(year, 12);

  if (options?.periodId !== undefined) {
    const found = allMonths.find((m) => m.periodId === options.periodId);
    if (found) {
      matched = [found];
      startDate = firstDay(found.year, found.month);
      endDate = lastDay(found.year, found.month);
    }
  } else if (options?.startDate || options?.endDate) {
    startDate = options.startDate ?? firstDay(year, 1);
    endDate = options.endDate ?? lastDay(year, 12);
    const sYm = startDate.slice(0, 7);
    const eYm = endDate.slice(0, 7);
    matched = allMonths.filter((m) => {
      const key = `${m.year}-${pad2(m.month)}`;
      return key >= sYm && key <= eYm;
    });
    if (matched.length === 0) {
      matched = [allMonths[allMonths.length - 1]!];
    }
  }

  const latest = matched[matched.length - 1]!;
  const latestIdxInYear = allMonths.findIndex(
    (m) => m.periodId === latest.periodId
  );
  const prevMonth =
    latestIdxInYear > 0 ? allMonths[latestIdxInYear - 1]! : null;

  const monthlyTrend: MonthlyTrendPoint[] = matched.map((m) => ({
    periodId: m.periodId,
    year: m.year,
    month: m.month,
    shortLabel: m.shortLabel,
    label: m.label,
    totalScore: m.totalScore,
    l1Score: m.l1Score,
    l2Score: m.l2Score,
    supportingScore: m.supportingScore,
    filledKpis: m.units.reduce((s, u) => s + u.filledKpis, 0),
  }));

  const unitTemplate = latest.units;
  const groups = unitTemplate.map((tpl) => {
    const perMonth = matched.map(
      (m) => m.units.find((u) => u.unitId === tpl.unitId)!
    );
    const totalKpis = perMonth.reduce((s, u) => s + u.totalKpis, 0);
    const filledKpis = perMonth.reduce((s, u) => s + u.filledKpis, 0);
    const checkedKpis = perMonth.reduce((s, u) => s + u.checkedKpis, 0);
    const avgScore = roundScore(
      perMonth.reduce((s, u) => s + u.weightedScore, 0) / perMonth.length
    );
    const completionRate =
      totalKpis > 0 ? roundScore((filledKpis / totalKpis) * 100) : 0;
    const checkedRate =
      totalKpis > 0 ? roundScore((checkedKpis / totalKpis) * 100) : 0;

    return {
      unitGroupId: tpl.unitGroupId,
      code: tpl.groupCode,
      name: tpl.groupName,
      inTotalScore: tpl.inTotalScore,
      sortOrder: tpl.sortOrder,
      unitCount: 1,
      totalKpis,
      filledKpis,
      checkedKpis,
      completionRate,
      checkedRate,
      averageScore: avgScore,
      units: [
        {
          unitId: tpl.unitId,
          unitCode: tpl.unitCode,
          unitName: tpl.unitName,
          unitLevel: tpl.unitLevel,
          unitGroupId: tpl.unitGroupId,
          totalKpis,
          filledKpis,
          checkedKpis,
          completionRate,
          checkedRate,
          totalWeight: 100,
          weightedScore: avgScore,
        },
      ],
    };
  });

  const includedGroups = groups.filter((g) => g.inTotalScore);
  const supportingGroups = groups.filter((g) => !g.inTotalScore);
  const totalScore = roundScore(
    includedGroups.reduce((s, g) => s + g.averageScore, 0) /
      includedGroups.length
  );
  const supportingScore = roundScore(
    supportingGroups.reduce((s, g) => s + g.averageScore, 0) /
      supportingGroups.length
  );
  const totalKpis = groups.reduce((s, g) => s + g.totalKpis, 0);
  const filledKpis = groups.reduce((s, g) => s + g.filledKpis, 0);
  const checkedKpis = groups.reduce((s, g) => s + g.checkedKpis, 0);

  const summary: DashboardScoreSummary = {
    totalScore,
    supportingScore,
    totalUnits: groups.length,
    totalKpis,
    filledKpis,
    checkedKpis,
    completionRate:
      totalKpis > 0 ? roundScore((filledKpis / totalKpis) * 100) : 0,
    checkedRate:
      totalKpis > 0 ? roundScore((checkedKpis / totalKpis) * 100) : 0,
    groups,
  };

  const l1Units = groups.flatMap((g) =>
    g.units.filter((u) => u.unitLevel === "L1")
  );
  const l2Units = groups.flatMap((g) =>
    g.units.filter((u) => u.unitLevel === "L2")
  );
  const l1Score = roundScore(
    l1Units.reduce((s, u) => s + u.weightedScore, 0) / l1Units.length
  );
  const l2Score = roundScore(
    l2Units.reduce((s, u) => s + u.weightedScore, 0) / l2Units.length
  );

  const availablePeriods: DashboardPeriodOption[] = [...allMonths]
    .reverse()
    .map((m) => ({
      id: m.periodId,
      year: m.year,
      month: m.month,
      label: m.label,
      status: m.status,
    }));

  const rangeLabel =
    matched.length === 1
      ? matched[0]!.label
      : `${MONTHS_ID[matched[0]!.month - 1]!.short} ${matched[0]!.year} - ${MONTHS_ID[latest.month - 1]!.short} ${latest.year}`;

  return {
    isMockData: true,
    period: {
      id: latest.periodId,
      year: latest.year,
      month: latest.month,
      label: latest.label,
      status: latest.status,
    },
    availablePeriods,
    range: {
      startDate,
      endDate,
      periodCount: matched.length,
      label: rangeLabel,
    },
    summary,
    overallPrevScore: prevMonth ? prevMonth.totalScore : null,
    levels: {
      l1: {
        score: l1Score,
        prevScore: prevMonth ? prevMonth.l1Score : null,
        filledKpis: l1Units.reduce((s, u) => s + u.filledKpis, 0),
        totalKpis: l1Units.reduce((s, u) => s + u.totalKpis, 0),
        unitCount: l1Units.length,
      },
      l2: {
        score: l2Score,
        prevScore: prevMonth ? prevMonth.l2Score : null,
        filledKpis: l2Units.reduce((s, u) => s + u.filledKpis, 0),
        totalKpis: l2Units.reduce((s, u) => s + u.totalKpis, 0),
        unitCount: l2Units.length,
      },
    },
    statusMix: latest.statusMix,
    watchlist: latest.watchlist,
    monthlyTrend,
  };
}
