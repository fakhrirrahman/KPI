import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "@/prisma/contract";
import contractJson from "@/prisma/contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

function createDbClient() {
  return postgres({
    contract,
    url: process.env["DATABASE_URL"],
  });
}

type DbClient = ReturnType<typeof createDbClient>;

const globalForPrisma = globalThis as unknown as {
  db: DbClient | undefined;
};

export const db = globalForPrisma.db ?? createDbClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.db = db;
}
