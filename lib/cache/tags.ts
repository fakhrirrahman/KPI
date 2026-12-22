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
  NOTIFICATIONS: "notifications",
} as const;

export function userAccessTag(userId: number): string {
  return `${CACHE_TAGS.USER_ACCESS}:${userId}`;
}

export function userNotificationsTag(userId: number): string {
  return `${CACHE_TAGS.NOTIFICATIONS}:${userId}`;
}

/**
 * Hanya menginvalidasi Next.js Data Cache tanpa menyiarkan event SSE global
 * (mis. untuk data privat per pengguna seperti badge notifikasi yang sudah
 * didorong secara spesifik via `publishUserNotification`).
 */
export function revalidateCacheTagsOnly(...tags: string[]): void {
  const uniqueTags = Array.from(new Set(tags));
  for (const tag of uniqueTags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Safe no-op outside Next.js request lifecycle (e.g. CLI scripts)
    }
  }
}

export function invalidateCacheTags(...tags: string[]): void {
  const uniqueTags = Array.from(new Set(tags));
  revalidateCacheTagsOnly(...uniqueTags);
  publishRealtimeTags(uniqueTags);
}
