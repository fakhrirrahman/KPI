import { requireApiAuth } from "@/app/api/_http/auth";
import { TooManyRequestsError } from "@/app/api/_http/errors";
import { API_RATE_LIMIT_POLICIES } from "@/app/api/_http/rate-limit";
import { ok, parseJsonBody } from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import { loginPayloadSchema } from "@/app/api/auth/payload/auth.payload";
import { authService } from "@/app/api/auth/service/auth.service";
import {
  clearAuthCookieOnResponse,
  setAuthCookieOnResponse,
} from "@/lib/auth/session";
import {
  consumeRateLimit,
  formatRetryAfterId,
  getClientIp,
  peekRateLimit,
  resetRateLimit,
} from "@/lib/rate-limit";

export const authController = {
  async login({ request }: ApiContext) {
    const payload = await parseJsonBody(request, loginPayloadSchema);
    const clientIp = getClientIp(request.headers);
    const identifier = payload.email.trim().toLowerCase();
    const failKey = `${API_RATE_LIMIT_POLICIES.LOGIN_FAILED_ACCOUNT.keyPrefix}:${clientIp}:${identifier}`;

    const precheck = peekRateLimit({
      key: failKey,
      limit: API_RATE_LIMIT_POLICIES.LOGIN_FAILED_ACCOUNT.limit,
      windowMs: API_RATE_LIMIT_POLICIES.LOGIN_FAILED_ACCOUNT.windowMs,
    });

    if (!precheck.allowed) {
      throw new TooManyRequestsError(
        `Terlalu banyak percobaan login gagal untuk akun ini. Coba lagi dalam ${formatRetryAfterId(precheck.retryAfterSec)}.`,
        precheck.retryAfterSec
      );
    }

    try {
      const result = await authService.login(payload);
      resetRateLimit(failKey);
      const response = ok(result, "Login berhasil.");
      return setAuthCookieOnResponse(response, result.token);
    } catch (error) {
      consumeRateLimit({
        key: failKey,
        limit: API_RATE_LIMIT_POLICIES.LOGIN_FAILED_ACCOUNT.limit,
        windowMs: API_RATE_LIMIT_POLICIES.LOGIN_FAILED_ACCOUNT.windowMs,
      });
      throw error;
    }
  },

  async logout() {
    const response = ok({ loggedOut: true }, "Logout berhasil.");
    return clearAuthCookieOnResponse(response);
  },

  async me({ request }: ApiContext) {
    const access = await requireApiAuth(request);
    return ok(authService.me(access));
  },
};
