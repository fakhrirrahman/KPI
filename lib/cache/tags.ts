import { revalidateTag } from "next/cache";
import { publishRealtimeTags } from "@/lib/realtime/events";

export const CACHE_TAGS = {
  USER_ACCESS: "user-access",
  UNIT_GROUPS: "unit-groups",
  UNITS: "units",
  PERIODS: "periods",
  SCORING_SCHEMES: "scoring-schemes",
  KPI_DEFINITIONS: "kpi-definitions",
  KPI_ENTRIES: "kpi-entries",
  PERSONNEL: "personnel",
  COACHING: "coaching",
} as const;

export function userAccessTag(userId: number): string {
  return `${CACHE_TAGS.USER_ACCESS}:${userId}`;
}

export function invalidateCacheTags(...tags: string[]): void {
  const uniqueTags = Array.from(new Set(tags));
  for (const tag of uniqueTags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Safe no-op outside Next.js request lifecycle (e.g. CLI scripts)
    }
  }

  publishRealtimeTags(uniqueTags);
}
