import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { BadRequestError } from "@/app/api/_http/errors";
import type { PaginationMeta } from "@/app/api/_http/pagination";

export function ok<T>(data: T, message?: string, status = 200) {
  return NextResponse.json(
    {
      ok: true,
      ...(message ? { message } : {}),
      data,
    },
    { status }
  );
}

export function okPaginated<T>(
  data: T[],
  pagination: PaginationMeta,
  message?: string,
  status = 200
) {
  return NextResponse.json(
    {
      ok: true,
      ...(message ? { message } : {}),
      data,
      meta: {
        pagination,
      },
    },
    { status }
  );
}

export function created<T>(data: T, message = "Created") {
  return ok(data, message, 201);
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function fail(
  message: string,
  status = 500,
  code = "INTERNAL_ERROR",
  details?: unknown
) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export async function parseJsonBody<TSchema extends z.ZodType>(
  request: NextRequest,
  schema: TSchema
): Promise<z.infer<TSchema>> {
  let raw: unknown;

  try {
    raw = await request.json();
  } catch {
    throw new BadRequestError("Invalid JSON request body.");
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new BadRequestError(
      "Validation failed.",
      z.flattenError(parsed.error).fieldErrors
    );
  }

  return parsed.data;
}

export function parsePositiveIntParam(
  value: string | undefined,
  paramName = "id"
): number {
  if (!value || !/^\d+$/.test(value)) {
    throw new BadRequestError(
      `Parameter '${paramName}' harus berupa angka positif.`
    );
  }

  const num = Number(value);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw new BadRequestError(`Parameter '${paramName}' tidak valid.`);
  }

  return num;
}
