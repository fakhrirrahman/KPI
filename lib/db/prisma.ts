import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { getServerEnv } from "@/lib/env";
import type { Contract } from "@/prisma/contract";
import contractJson from "@/prisma/contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

const currentContractHash = `${contractJson.storage.storageHash}:${contractJson.execution.executionHash}`;

function createDbClient() {
  const { DATABASE_URL } = getServerEnv();

  return postgres({
    contract,
    url: DATABASE_URL,
  });
}

type DbClient = ReturnType<typeof createDbClient>;

const globalForPrisma = globalThis as unknown as {
  db: DbClient | undefined;
  dbContractHash: string | undefined;
};

const shouldRecreate =
  !globalForPrisma.db || globalForPrisma.dbContractHash !== currentContractHash;

export const db = shouldRecreate ? createDbClient() : globalForPrisma.db!;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.db = db;
  globalForPrisma.dbContractHash = currentContractHash;
}
