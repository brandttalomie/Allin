import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { PlatformStateService } from "../platform/platform-state.service";
import { PlatformSecurityConfigService } from "../platform/platform-security-config.service";

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const rateLimitStore = new Map<string, RateLimitEntry>();

function writeJsonError(response: Response, statusCode: number, requestId: string, message: string) {
  response.status(statusCode).json({
    success: false,
    error: {
      code: statusCode,
      message,
      requestId,
    },
  });
}

function sanitizeIncomingValue(value: string | undefined) {
  if (!value) return "";
  return value.trim().replace(/[^a-zA-Z0-9,:._@-]/g, "");
}

export function createSecurityHeadersMiddleware() {
  return (_request: Request, response: Response, next: NextFunction) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    response.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    response.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    response.setHeader("Cache-Control", "no-store");
    next();
  };
}

export function createRequestIdentityMiddleware(
  securityConfig: PlatformSecurityConfigService,
  platformState: PlatformStateService,
) {
  return (request: Request, response: Response, next: NextFunction) => {
    const incomingRequestId = sanitizeIncomingValue(request.header("x-request-id"));
    const requestId = incomingRequestId || `req-${randomUUID()}`;
    request.headers["x-request-id"] = requestId;
    response.setHeader("x-request-id", requestId);

    const requestPath = request.path || "";
    if (requestPath.startsWith("/api/health") || requestPath.startsWith("/api/auth/")) {
      next();
      return;
    }

    const sessionUserId = request.sessionAuthenticated ? sanitizeIncomingValue(request.header("x-user-id")) : "";
    const sessionOrgId = request.sessionAuthenticated ? sanitizeIncomingValue(request.header("x-org-id")) : "";
    const fallbackUserId = securityConfig.allowInsecureDevDefaults ? "user-adjuster-demo" : "";
    const userId = sessionUserId || fallbackUserId;

    if (!userId) {
      writeJsonError(response, 401, requestId, "Missing user identity.");
      return;
    }

    try {
      const user = platformState.getUser(userId);
      const organizationId = sessionOrgId || user.organizationId;
      request.headers["x-user-id"] = user.id;
      request.headers["x-org-id"] = organizationId;
      request.headers["x-user-roles"] = user.roles.join(",");
      next();
    } catch {
      if (!securityConfig.allowInsecureDevDefaults) {
        writeJsonError(response, 401, requestId, "Invalid user identity.");
        return;
      }

      request.headers["x-user-id"] = fallbackUserId;
      request.headers["x-org-id"] = "org-1";
      request.headers["x-user-roles"] = "adjuster";
      next();
    }
  };
}

export function createRateLimitMiddleware(securityConfig: PlatformSecurityConfigService) {
  return (request: Request, response: Response, next: NextFunction) => {
    const requestId = sanitizeIncomingValue(request.header("x-request-id")) || `req-${randomUUID()}`;
    const clientAddress = sanitizeIncomingValue(request.ip || request.socket.remoteAddress || "unknown");
    const routeKey = `${request.method}:${request.path}:${clientAddress}`;
    const now = Date.now();
    const existing = rateLimitStore.get(routeKey);

    if (!existing || existing.resetAt <= now) {
      rateLimitStore.set(routeKey, {
        count: 1,
        resetAt: now + securityConfig.rateLimitWindowMs,
      });
      next();
      return;
    }

    if (existing.count >= securityConfig.rateLimitMax) {
      response.setHeader("Retry-After", Math.ceil((existing.resetAt - now) / 1000));
      writeJsonError(response, 429, requestId, "Rate limit exceeded.");
      return;
    }

    existing.count += 1;
    next();
  };
}
