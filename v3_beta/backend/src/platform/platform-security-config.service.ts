import { Injectable } from "@nestjs/common";

function parseBoolean(value: string | undefined, fallback: boolean) {
  if (value == null) return fallback;
  return value === "1" || value.toLowerCase() === "true";
}

function parseNumber(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

@Injectable()
export class PlatformSecurityConfigService {
  readonly nodeEnv = process.env.NODE_ENV?.toLowerCase() || "development";
  readonly isProduction = this.nodeEnv === "production";
  readonly isLocalDevelopment = this.nodeEnv === "development";
  readonly port = parseNumber(process.env.PORT, 3001);
  readonly maxBodySize = process.env.MAX_BODY_SIZE || "1mb";
  readonly rateLimitWindowMs = parseNumber(process.env.RATE_LIMIT_WINDOW_MS, 60_000);
  readonly rateLimitMax = parseNumber(process.env.RATE_LIMIT_MAX, this.isProduction ? 120 : 300);
  readonly allowInsecureDevDefaults = parseBoolean(process.env.ALLOW_INSECURE_DEV_DEFAULTS, false);
  readonly allowMockAuth = parseBoolean(process.env.ALLOW_MOCK_AUTH, this.isLocalDevelopment);
  readonly trustProxy = parseBoolean(process.env.TRUST_PROXY, false);
  readonly allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://127.0.0.1:4173,http://localhost:4173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}
