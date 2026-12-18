import "dotenv/config";
import { db } from "@/lib/db/prisma";
import { seedY2KpiEntries } from "./seed-y2-entries-lib";

async function main() {
  try {
    const result = await seedY2KpiEntries();
    console.log(
      `Realisasi KPI Y2 (Agu 2025 - Jul 2026) siap: ${result.total} entri (${result.created} dibuat, ${result.updated} diperbarui, ${result.unchanged} sudah sinkron, ${result.skipped} dilewati).`
    );
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Gagal menjalankan seeder realisasi KPI Y2:", error);
  process.exit(1);
});
