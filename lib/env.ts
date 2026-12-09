import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .refine(
      (val) => /^postgres(ql)?:\/\//.test(val),
      "DATABASE_URL must be a valid PostgreSQL connection string (postgresql://...)"
    ),
});

const jwtEnvSchema = z.object({
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters long"),
  JWT_EXPIRES_IN: z.string().min(1).default("7d"),
});

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type JwtEnv = z.infer<typeof jwtEnvSchema>;
export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cachedServerEnv: ServerEnv | undefined;
let cachedJwtEnv: JwtEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() cannot be called on the client.");
  }

  if (cachedServerEnv) {
    return cachedServerEnv;
  }

  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
  });

  if (!parsed.success) {
    const errors = z.flattenError(parsed.error).fieldErrors;
    throw new Error(
      `Invalid server environment variables: ${JSON.stringify(errors)}`
    );
  }

  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

export function getJwtEnv(): JwtEnv {
  if (typeof window !== "undefined") {
    throw new Error("getJwtEnv() cannot be called on the client.");
  }

  if (cachedJwtEnv) {
    return cachedJwtEnv;
  }

  const parsed = jwtEnvSchema.safeParse({
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  });

  if (!parsed.success) {
    const errors = z.flattenError(parsed.error).fieldErrors;
    throw new Error(
      `Invalid JWT environment variables: ${JSON.stringify(errors)}`
    );
  }

  cachedJwtEnv = parsed.data;
  return cachedJwtEnv;
}

export const publicEnv: PublicEnv = publicEnvSchema.parse({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
});
