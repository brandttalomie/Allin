import { randomUUID } from "node:crypto";
import { createClient } from "redis";

export type SessionRecord = { userId: string; organizationId: string; roles: string[]; createdAt: number; touchedAt: number };
type RedisLike = { isOpen?: boolean; connect?: () => Promise<unknown>; get(key: string): Promise<string | null>; set(key: string, value: string, options?: { EX?: number }): Promise<unknown>; del(key: string): Promise<unknown> };

const cfg = {
  enabled: /^(1|true)$/i.test(process.env.ENABLE_REDIS_SESSIONS || ""),
  url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  ttlSeconds: Number(process.env.SESSION_TTL_SECONDS || 1800),
  rotateSeconds: Number(process.env.SESSION_ROTATE_SECONDS || 900),
  cookieName: process.env.SESSION_COOKIE_NAME || "allin.sid",
  keyPrefix: process.env.SESSION_KEY_PREFIX || "allin:sess:",
};

let redisClient: RedisLike | null = null;
function sessionKey(sid: string) { return `${cfg.keyPrefix}${sid}`; }
function now() { return Date.now(); }
function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter((part) => part.includes("="))
      .map((part) => {
        const index = part.indexOf("=");
        return [safeDecode(part.slice(0, index)), safeDecode(part.slice(index + 1))];
      }),
  );
}

export function serializeSessionCookie(sessionId = "", maxAge = cfg.ttlSeconds) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${cfg.cookieName}=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export class SessionStore {
  constructor(private readonly clientFactory: () => RedisLike = () => {
    redisClient ??= createClient({ url: cfg.url });
    return redisClient;
  }) {}

  isEnabled() { return cfg.enabled; }

  private async client() {
    const client = this.clientFactory();
    if (client.connect && client.isOpen === false) await client.connect();
    return client;
  }

  async create(record: Omit<SessionRecord, "createdAt" | "touchedAt">) {
    const sessionId = randomUUID();
    const payload = { ...record, createdAt: now(), touchedAt: now() };
    await (await this.client()).set(sessionKey(sessionId), JSON.stringify(payload), { EX: cfg.ttlSeconds });
    return { sessionId, record: payload };
  }

  async read(sessionId: string) {
    const raw = await (await this.client()).get(sessionKey(sessionId));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SessionRecord;
    } catch {
      await this.destroy(sessionId);
      return null;
    }
  }

  async touch(sessionId: string, record: SessionRecord) {
    const current = await this.read(sessionId);
    if (!current) return null;
    const rotated = now() - current.createdAt >= cfg.rotateSeconds;
    const next = { ...current, touchedAt: now() };
    if (!rotated) {
      await (await this.client()).set(sessionKey(sessionId), JSON.stringify(next), { EX: cfg.ttlSeconds });
      return { sessionId, record: next, rotated: false };
    }
    const replacement = await this.create(next);
    await this.destroy(sessionId);
    return { ...replacement, rotated: true };
  }

  async destroy(sessionId: string) {
    await (await this.client()).del(sessionKey(sessionId));
  }
}

export const sessionStore = new SessionStore();
export const sessionConfig = cfg;
