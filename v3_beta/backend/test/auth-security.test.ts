process.env.ALLOW_INSECURE_DEV_DEFAULTS = "false";
process.env.ALLOW_MOCK_AUTH = "false";

import * as assert from "node:assert/strict";
import { createRequestIdentityMiddleware } from "../src/common/http-hardening";
import { resolveRequestContext } from "../src/common/request-context";
import { PlatformSecurityConfigService } from "../src/platform/platform-security-config.service";

async function main() {
  const securityConfig = new PlatformSecurityConfigService();
  const middleware = createRequestIdentityMiddleware(securityConfig, {
    getUser(userId: string) {
      if (userId === "user-adjuster-demo") {
        return { id: userId, organizationId: "org-1", roles: ["adjuster"] };
      }
      throw new Error("missing user");
    },
  } as never);

  const requestHeaders: Record<string, string | undefined> = {
    "x-user-id": "user-manager-demo",
    "x-org-id": "org-1",
  };
  let responseCode = 200;
  await middleware(
    { headers: requestHeaders, header: (name: string) => requestHeaders[name], path: "/api/claims", method: "GET", socket: {} } as never,
    { status: (code: number) => { responseCode = code; return { json: () => undefined } as never; }, json: () => undefined, setHeader: () => undefined } as never,
    () => undefined,
  );
  assert.equal(responseCode, 401, "spoofed identity headers should be rejected without an authenticated session");

  const context = resolveRequestContext({});
  assert.equal(context.userId, "", "request context should not default to a demo user");
  assert.deepEqual(context.roles, [], "request context should not default to adjuster role");
  assert.equal(securityConfig.allowMockAuth, false, "mock auth should require explicit enablement");
  assert.equal(securityConfig.allowInsecureDevDefaults, false, "insecure identity fallbacks should be opt-in");

  console.log("auth security tests passed");
}

void main();
