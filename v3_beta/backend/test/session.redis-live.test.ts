process.env.ENABLE_REDIS_SESSIONS = "true";
process.env.ALLOW_INSECURE_DEV_DEFAULTS = "false";
process.env.SESSION_TTL_SECONDS = process.env.SESSION_TTL_SECONDS || "30";
process.env.SESSION_ROTATE_SECONDS = process.env.SESSION_ROTATE_SECONDS || "1";

import * as assert from "node:assert/strict";
import { createClient } from "redis";
import { parseCookies, sessionConfig } from "../src/modules/auth/session.store";

async function main() {
  const redis = createClient({ url: sessionConfig.url });
  try {
    await redis.connect();
    await redis.ping();
  } catch {
    console.log(`skipping live redis test: unable to reach ${sessionConfig.url}`);
    return;
  }

  let NestFactory: typeof import("@nestjs/core").NestFactory;
  let json: typeof import("express").json;
  let urlencoded: typeof import("express").urlencoded;
  let AppModule: typeof import("../src/app.module").AppModule;
  let createRateLimitMiddleware: typeof import("../src/common/http-hardening").createRateLimitMiddleware;
  let createRequestIdentityMiddleware: typeof import("../src/common/http-hardening").createRequestIdentityMiddleware;
  let createSecurityHeadersMiddleware: typeof import("../src/common/http-hardening").createSecurityHeadersMiddleware;
  let createSessionMiddleware: typeof import("../src/middleware/session.middleware").createSessionMiddleware;
  let PlatformSecurityConfigService: typeof import("../src/platform/platform-security-config.service").PlatformSecurityConfigService;
  let PlatformStateService: typeof import("../src/platform/platform-state.service").PlatformStateService;

  try {
    ({ NestFactory } = await import("@nestjs/core"));
    ({ json, urlencoded } = await import("express"));
    ({ AppModule } = await import("../src/app.module"));
    ({ createRateLimitMiddleware, createRequestIdentityMiddleware, createSecurityHeadersMiddleware } = await import("../src/common/http-hardening"));
    ({ createSessionMiddleware } = await import("../src/middleware/session.middleware"));
    ({ PlatformSecurityConfigService } = await import("../src/platform/platform-security-config.service"));
    ({ PlatformStateService } = await import("../src/platform/platform-state.service"));
  } catch (error) {
    console.log(`skipping live redis test: backend bootstrap unavailable (${(error as Error).message})`);
    await redis.quit();
    return;
  }

  const app = await NestFactory.create(AppModule, { logger: false });
  const securityConfig = app.get(PlatformSecurityConfigService);
  const platformState = app.get(PlatformStateService);
  const expressApp = app.getHttpAdapter().getInstance();

  expressApp.disable("x-powered-by");
  if (securityConfig.trustProxy) expressApp.set("trust proxy", 1);
  app.use(json({ limit: securityConfig.maxBodySize }));
  app.use(urlencoded({ extended: true, limit: securityConfig.maxBodySize }));
  app.use(createSecurityHeadersMiddleware());
  app.use(createRateLimitMiddleware(securityConfig));
  app.use(createSessionMiddleware());
  app.use(createRequestIdentityMiddleware(securityConfig, platformState));
  app.setGlobalPrefix("api");
  await app.listen(0);

  const address = app.getHttpServer().address();
  const baseUrl = `http://127.0.0.1:${typeof address === "string" ? 3001 : address.port}`;
  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "user-adjuster-demo" }),
  });
  assert.equal(loginResponse.ok, true, "login should succeed");
  const loginCookie = loginResponse.headers.get("set-cookie") || "";
  const firstSessionId = parseCookies(loginCookie)[sessionConfig.cookieName];
  assert.ok(firstSessionId, "login should issue session cookie");
  assert.ok(await redis.get(`${sessionConfig.keyPrefix}${firstSessionId}`), "session should be persisted in redis");

  const sessionResponse = await fetch(`${baseUrl}/api/auth/session`, { headers: { Cookie: loginCookie } });
  assert.equal(sessionResponse.ok, true, "session should resolve with cookie");
  const sessionCookie = sessionResponse.headers.get("set-cookie") || "";
  assert.equal(parseCookies(sessionCookie)[sessionConfig.cookieName], firstSessionId, "rolling refresh should retain session id before rotation");

  await new Promise((resolve) => setTimeout(resolve, 1100));
  const rotatedResponse = await fetch(`${baseUrl}/api/auth/session`, { headers: { Cookie: sessionCookie || loginCookie } });
  const rotatedCookie = rotatedResponse.headers.get("set-cookie") || "";
  const rotatedSessionId = parseCookies(rotatedCookie)[sessionConfig.cookieName];
  assert.ok(rotatedSessionId && rotatedSessionId !== firstSessionId, "aged session should rotate id");
  assert.equal(await redis.get(`${sessionConfig.keyPrefix}${firstSessionId}`), null, "original session should be removed after rotation");

  const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
    method: "POST",
    headers: { Cookie: rotatedCookie },
  });
  const logoutCookie = logoutResponse.headers.get("set-cookie") || "";
  assert.match(logoutCookie, /Max-Age=0/, "logout should clear cookie");
  assert.equal(await redis.get(`${sessionConfig.keyPrefix}${rotatedSessionId}`), null, "logout should invalidate rotated session");

  await app.close();
  await redis.quit();
  console.log("live redis session integration passed");
}

void main();
