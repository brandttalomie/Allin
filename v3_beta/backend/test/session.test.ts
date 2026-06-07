import * as assert from "node:assert/strict";
import { createSessionMiddleware } from "../src/middleware/session.middleware";
import { SessionStore, parseCookies } from "../src/modules/auth/session.store";

class FakeRedis {
  readonly data: Map<string, string> = new Map<string, string>();
  readonly ttl: Map<string, number> = new Map<string, number>();
  async get(key: string) { return this.data.get(key) ?? null; }
  async set(key: string, value: string, options?: { EX?: number }) { this.data.set(key, value); if (options?.EX) this.ttl.set(key, options.EX); }
  async del(key: string) { this.data.delete(key); this.ttl.delete(key); }
}

async function main() {
  const fake = new FakeRedis();
  const store = new SessionStore(() => fake);
  const created = await store.create({ userId: "u1", organizationId: "o1", roles: ["adjuster"] });
  assert.equal(fake.ttl.size, 1, "ttl should be applied");
  assert.equal((await store.read(created.sessionId))?.userId, "u1", "created session should be readable");
  assert.equal(parseCookies("allin.sid=abc%ZZ; theme=light")["allin.sid"], "abc%ZZ", "malformed cookies should not throw or drop values");

  const corruptSessionId = "corrupt-session";
  await fake.set(`allin:sess:${corruptSessionId}`, "{not-json", { EX: 1800 });
  assert.equal(await store.read(corruptSessionId), null, "corrupt session payloads should be treated as missing");
  assert.equal(fake.data.has(`allin:sess:${corruptSessionId}`), false, "corrupt session payloads should be cleaned up");

  const middleware = createSessionMiddleware(store);
  const rollingHeaders: Record<string, string | undefined> = { cookie: `allin.sid=${created.sessionId}` };
  let rollingCookie = "";
  await middleware(
    { headers: rollingHeaders, header: (name: string) => rollingHeaders[name], path: "/api/auth/session", method: "GET", socket: {} } as never,
    { setHeader: (name: string, value: string | number) => { if (name === "Set-Cookie") rollingCookie = String(value); } } as never,
    () => undefined,
  );
  assert.equal(rollingHeaders["x-user-id"], "u1", "middleware should hydrate user header");
  assert.equal(parseCookies(rollingCookie)["allin.sid"], created.sessionId, "active sessions should refresh the existing cookie");

  await fake.set(`allin:sess:${created.sessionId}`, JSON.stringify({ ...(await store.read(created.sessionId))!, createdAt: 0 }), { EX: 1800 });
  const headers: Record<string, string | undefined> = { cookie: `allin.sid=${created.sessionId}` };
  let setCookie = "";
  await middleware(
    { headers, header: (name: string) => headers[name], path: "/api/auth/session", method: "GET", socket: {} } as never,
    { setHeader: (name: string, value: string | number) => { if (name === "Set-Cookie") setCookie = String(value); } } as never,
    () => undefined,
  );
  const rotatedCookie = parseCookies(setCookie)["allin.sid"];
  assert.notEqual(rotatedCookie, created.sessionId, "rotation should issue a new session id");
  assert.equal(await store.read(created.sessionId), null, "rotation should invalidate the original session");

  const missingHeaders: Record<string, string | undefined> = { cookie: `allin.sid=${rotatedCookie}` };
  await fake.del(`allin:sess:${rotatedCookie}`);
  let clearedCookie = "";
  await middleware(
    { headers: missingHeaders, header: (name: string) => missingHeaders[name], path: "/api/auth/session", method: "GET", socket: {} } as never,
    { setHeader: (name: string, value: string | number) => { if (name === "Set-Cookie") clearedCookie = String(value); } } as never,
    () => undefined,
  );
  assert.equal(missingHeaders["x-user-id"], undefined, "expired sessions should not hydrate headers");
  assert.match(clearedCookie, /Max-Age=0/, "expired sessions should clear the cookie");

  const raceStore = new SessionStore(() => fake);
  const raceSession = await raceStore.create({ userId: "u2", organizationId: "o2", roles: ["adjuster"] });
  let readCount = 0;
  const raceAwareStore = Object.assign(Object.create(Object.getPrototypeOf(raceStore)), raceStore, {
    async read(sessionId: string) {
      readCount += 1;
      if (readCount > 1) await raceStore.destroy(sessionId);
      return raceStore.read(sessionId);
    },
  }) as SessionStore;
  const raceMiddleware = createSessionMiddleware(raceAwareStore);
  const raceHeaders: Record<string, string | undefined> = { cookie: `allin.sid=${raceSession.sessionId}` };
  let raceClearedCookie = "";
  await raceMiddleware(
    { headers: raceHeaders, header: (name: string) => raceHeaders[name], path: "/api/auth/session", method: "GET", socket: {} } as never,
    { setHeader: (name: string, value: string | number) => { if (name === "Set-Cookie") raceClearedCookie = String(value); } } as never,
    () => undefined,
  );
  assert.equal(raceHeaders["x-user-id"], undefined, "sessions lost between read and touch should not hydrate headers");
  assert.match(raceClearedCookie, /Max-Age=0/, "sessions lost between read and touch should clear the cookie");

  await store.destroy(created.sessionId);
  assert.equal(await store.read(created.sessionId), null, "destroy should invalidate session");
  console.log("session tests passed");
}

void main();
