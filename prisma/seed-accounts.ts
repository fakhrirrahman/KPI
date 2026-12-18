import "dotenv/config";
import { db } from "@/lib/db/prisma";
import { DEFAULT_ROLE_CODES } from "@/lib/auth/permissions";
import {
  getSeedAccountPassword,
  seedRoleAccounts,
  type SeedUnitRef,
} from "./seed-accounts-lib";

const REQUIRED_ROLE_CODES = [
  DEFAULT_ROLE_CODES.SUPERADMIN,
  DEFAULT_ROLE_CODES.ADMIN,
  DEFAULT_ROLE_CODES.LEADER,
  DEFAULT_ROLE_CODES.STAKEHOLDER,
];

async function main() {
  try {
    const roles = await db.orm.public.Role.all();
    const roleIdByCode = new Map(roles.map((role) => [role.code, role.id]));

    const missingRoles = REQUIRED_ROLE_CODES.filter(
      (code) => !roleIdByCode.has(code)
    );
    if (missingRoles.length > 0) {
      throw new Error(
        `Role belum tersedia: ${missingRoles.join(", ")}. Jalankan "bun run db:seed" terlebih dahulu.`
      );
    }

    const allUnits = await db.orm.public.Unit.all();
    const activeUnits: SeedUnitRef[] = allUnits
      .filter((unit) => unit.isActive)
      .sort(
        (a, b) => a.sortOrder - b.sortOrder || a.id - b.id
      )
      .map((unit) => ({ code: unit.code, name: unit.name }));

    if (activeUnits.length === 0) {
      console.warn(
        "Belum ada unit aktif; akun Leader per unit tidak dibuat. Jalankan \"bun run db:seed\" untuk membuat master unit."
      );
    }

    const unitIdByCode = new Map(allUnits.map((unit) => [unit.code, unit.id]));
    const result = await seedRoleAccounts(
      roleIdByCode,
      unitIdByCode,
      activeUnits
    );

    console.log(
      `Akun role siap: ${result.total} total (${result.created} dibuat, ${result.updated} disinkronkan, ${result.removed} akun legacy dibersihkan).`
    );
    for (const account of result.accounts) {
      const unitLabel = account.unitCode
        ? ` | unit: ${account.unitCode}`
        : "";
      console.log(
        `- ${account.email} | username: ${account.username} | role: ${account.roleCode}${unitLabel}`
      );
    }
    console.log(
      `Password mengikuti SEED_ACCOUNT_PASSWORD / SEED_SUPERADMIN_PASSWORD${
        getSeedAccountPassword() === "ChangeMe123!"
          ? " (fallback default ChangeMe123!)"
          : ""
      }.`
    );
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Gagal menjalankan seeder akun role:", error);
  process.exit(1);
});
