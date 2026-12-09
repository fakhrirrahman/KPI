import { ok } from "@/app/api/_http/response";

export const healthController = {
  check() {
    return ok({
      status: "ok",
      timestamp: new Date().toISOString(),
    });
  },
};
