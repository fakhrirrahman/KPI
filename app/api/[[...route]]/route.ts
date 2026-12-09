import type { NextRequest } from "next/server";
import { dispatchApiRequest } from "@/app/api/_http/router";
import { apiRoutes } from "@/app/api/routes";

type CatchAllContext = {
  params: Promise<{ route?: string[] }>;
};

async function handle(request: NextRequest, context: CatchAllContext) {
  const { route } = await context.params;
  return dispatchApiRequest(apiRoutes, request, route ?? []);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
