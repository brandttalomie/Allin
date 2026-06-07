import { ForbiddenException } from "@nestjs/common";

export interface RequestContext {
  organizationId: string;
  userId: string;
  requestId: string;
  roles: string[];
}

function readHeader(headers: Record<string, string | string[] | undefined>, key: string) {
  const value = headers[key];
  return Array.isArray(value) ? value[0] : value;
}

function sanitizeIdentifier(value: string | undefined, fallback: string) {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  const sanitized = trimmed.replace(/[^a-zA-Z0-9:_-]/g, "");
  return sanitized || fallback;
}

function readRoles(headers: Record<string, string | string[] | undefined>) {
  const explicitRoles = readHeader(headers, "x-user-roles") || readHeader(headers, "x-user-role");
  if (!explicitRoles) return [];
  return explicitRoles
    .split(",")
    .map((role) => role.trim().toLowerCase())
    .filter(Boolean);
}

export function resolveRequestContext(headers: Record<string, string | string[] | undefined>): RequestContext {
  return {
    organizationId: sanitizeIdentifier(readHeader(headers, "x-org-id"), ""),
    userId: sanitizeIdentifier(readHeader(headers, "x-user-id"), ""),
    requestId: sanitizeIdentifier(readHeader(headers, "x-request-id"), "req-local"),
    roles: readRoles(headers),
  };
}

export function requireRequestRole(context: RequestContext, allowedRoles: string[]) {
  if (context.roles.some((role) => allowedRoles.includes(role))) {
    return;
  }

  throw new ForbiddenException(`This action requires one of the following roles: ${allowedRoles.join(", ")}`);
}
