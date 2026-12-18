import { db } from "@/lib/db/prisma";
import {
  buildScoringSnapshot,
  roundScore,
  type JsonSafeValue,
  type ScoringSchemeRule,
} from "@/lib/kpi/scoring";
import { Y2_KPI_ENTRY_GROUPS } from "./seed-y2-entries-data";

export interface SeedY2EntriesResult {
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
}

const CHUNK_SIZE = 25;

function resolveAchievementStatus(
  score: number,
  weight: number
): "ACHIEVED" | "ON_PROGRESS" | "NOT_ACHIEVED" {
  if (weight > 0 && score >= weight - 0.001) {
    return "ACHIEVED";
  }
  if (score > 0) {
    return "ON_PROGRESS";
  }
  return "NOT_ACHIEVED";
}

function buildVerifiedScoringSnapshot(
  scheme: ScoringSchemeRule | null,
  actualValue: string,
  weight: number,
  excelScore: number
): JsonSafeValue | null {
  if (!scheme) return null;

  const base = buildScoringSnapshot(scheme, actualValue, weight);
  if (typeof base !== "object" || base === null || Array.isArray(base)) {
    return base;
  }

  const ratio = weight > 0 ? roundScore(excelScore / weight, 4) : 0;
  return {
    ...base,
    scoreRatio: ratio,
    calculatedScore: roundScore(excelScore, 4),
  };
}

function getPeriodEndUtc(year: number, month: number): Date {
  // Tanggal terakhir bulan terkait pukul 10:00 UTC (17:00 WIB)
  return new Date(Date.UTC(year, month, 0, 10, 0, 0));
}

export async function seedY2KpiEntries(): Promise<SeedY2EntriesResult> {
  const [definitions, periods, existingEntries, users] = await Promise.all([
    db.orm.public.KpiDefinition.include("scoringScheme", (scheme) =>
      scheme.include("tiers")
    ).all(),
    db.orm.public.Period.all(),
    db.orm.public.KpiEntry.all(),
    db.orm.public.User.all(),
  ]);

  const userByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u]));
  const checkerUser =
    userByEmail.get("admin@kpi.local") ??
    userByEmail.get("superadmin@kpi.local") ??
    users[0];
  const creatorUser =
    userByEmail.get("leader@kpi.local") ?? checkerUser;

  if (!checkerUser || !creatorUser) {
    throw new Error(
      'Belum ada akun user di database. Jalankan "bun run db:seed:accounts" atau "bun run db:seed" terlebih dahulu.'
    );
  }

  const defByCode = new Map(
    definitions.map((d) => [d.code.toUpperCase(), d])
  );
  const periodByKey = new Map(
    periods.map((p) => [`${p.year}-${p.month}`, p])
  );
  const existingByKey = new Map(
    existingEntries.map((e) => [`${e.kpiDefinitionId}:${e.periodId}`, e])
  );

  interface PreparedTask {
    existingId: number | null;
    kpiDefinitionId: number;
    periodId: number;
    actualValue: string;
    score: number;
    weightSnapshot: number;
    scoringSnapshot: JsonSafeValue | null;
    achievementStatus: "ACHIEVED" | "ON_PROGRESS" | "NOT_ACHIEVED";
    remark: string | null;
    checkedAt: Date;
  }

  const tasks: PreparedTask[] = [];
  let unchanged = 0;
  let skipped = 0;

  for (const group of Y2_KPI_ENTRY_GROUPS) {
    const def = defByCode.get(group.kpiCode.toUpperCase());
    if (!def) {
      skipped += group.months.length;
      continue;
    }

    const schemeRule: ScoringSchemeRule | null = def.scoringScheme
      ? {
          id: def.scoringScheme.id,
          code: def.scoringScheme.code,
          name: def.scoringScheme.name,
          valueType: def.scoringScheme.valueType,
          direction: def.scoringScheme.direction,
          unitLabel: def.scoringScheme.unitLabel,
          tiers: def.scoringScheme.tiers ?? [],
        }
      : null;

    const remark = group.remark ?? null;

    for (const [year, month, actualValue, rawScore] of group.months) {
      const period = periodByKey.get(`${year}-${month}`);
      if (!period) {
        skipped++;
        continue;
      }

      const score = roundScore(rawScore, 4);
      const weightSnapshot = roundScore(def.weight, 4);
      const achievementStatus = resolveAchievementStatus(score, weightSnapshot);
      const existing = existingByKey.get(`${def.id}:${period.id}`);

      if (
        existing &&
        existing.actualValue === actualValue &&
        Math.abs(existing.score - score) < 0.0001 &&
        Math.abs(existing.weightSnapshot - weightSnapshot) < 0.0001 &&
        existing.achievementStatus === achievementStatus &&
        (existing.remark ?? null) === remark &&
        existing.status === "CHECKED" &&
        existing.isChecked === true
      ) {
        unchanged++;
        continue;
      }

      const scoringSnapshot = buildVerifiedScoringSnapshot(
        schemeRule,
        actualValue,
        weightSnapshot,
        score
      );

      tasks.push({
        existingId: existing ? existing.id : null,
        kpiDefinitionId: def.id,
        periodId: period.id,
        actualValue,
        score,
        weightSnapshot,
        scoringSnapshot,
        achievementStatus,
        remark,
        checkedAt: getPeriodEndUtc(year, month),
      });
    }
  }

  let created = 0;
  let updated = 0;

  for (let i = 0; i < tasks.length; i += CHUNK_SIZE) {
    const chunk = tasks.slice(i, i + CHUNK_SIZE);
    await Promise.all(
      chunk.map(async (task) => {
        if (task.existingId !== null) {
          await db.orm.public.KpiEntry.where({ id: task.existingId }).update({
            actualValue: task.actualValue,
            score: task.score,
            weightSnapshot: task.weightSnapshot,
            scoringSnapshot: task.scoringSnapshot,
            achievementStatus: task.achievementStatus,
            remark: task.remark,
            status: "CHECKED",
            isChecked: true,
            checkedById: checkerUser.id,
            checkedAt: task.checkedAt,
            updatedById: checkerUser.id,
          });
          updated++;
          return;
        }

        await db.orm.public.KpiEntry.create({
          kpiDefinitionId: task.kpiDefinitionId,
          periodId: task.periodId,
          actualValue: task.actualValue,
          score: task.score,
          weightSnapshot: task.weightSnapshot,
          scoringSnapshot: task.scoringSnapshot,
          achievementStatus: task.achievementStatus,
          remark: task.remark,
          status: "CHECKED",
          isChecked: true,
          checkedById: checkerUser.id,
          checkedAt: task.checkedAt,
          createdById: creatorUser.id,
          updatedById: checkerUser.id,
        });
        created++;
      })
    );
  }

  return {
    total: created + updated + unchanged,
    created,
    updated,
    unchanged,
    skipped,
  };
}
