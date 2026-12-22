import { NextResponse } from "next/server";
import { ok } from "@/app/api/_http/response";
import { db } from "@/lib/db/prisma";

export const healthController = {
  async check() {
    const startedAt = Date.now();
    try {
      await db.orm.public.Role.select("id").limit(1).all();
      const latencyMs = Date.now() - startedAt;
      return ok({
        status: "ok",
        database: "connected",
        latencyMs,
        timestamp: new Date().toISOString(),
      });
    } catch {
      const latencyMs = Date.now() - startedAt;
      return NextResponse.json(
        {
          ok: false,
          data: {
            status: "degraded",
            database: "disconnected",
            latencyMs,
            timestamp: new Date().toISOString(),
          },
          error: {
            code: "DATABASE_UNAVAILABLE",
            message: "Koneksi database PostgreSQL tidak tersedia.",
          },
        },
        { status: 503 }
      );
    }
  },
};
