import { requireApiAuth } from "@/app/api/_http/auth";
import { ok, parseJsonBody } from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import { loginPayloadSchema } from "@/app/api/auth/payload/auth.payload";
import { authService } from "@/app/api/auth/service/auth.service";
import {
  clearAuthCookieOnResponse,
  setAuthCookieOnResponse,
} from "@/lib/auth/session";

export const authController = {
  async login({ request }: ApiContext) {
    const payload = await parseJsonBody(request, loginPayloadSchema);
    const result = await authService.login(payload);
    const response = ok(result, "Login berhasil.");
    return setAuthCookieOnResponse(response, result.token);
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
