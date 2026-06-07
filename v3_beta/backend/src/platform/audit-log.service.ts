import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";

export interface AuditEntry {
  id: string;
  organizationId: string;
  actorUserId?: string;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditLogService {
  private readonly entries: AuditEntry[] = [];

  private sanitizeMetadata(metadata?: Record<string, unknown>) {
    if (!metadata) return undefined;

    const sanitizedEntries = Object.entries(metadata).slice(0, 25).map(([key, value]) => {
      const normalizedKey = key.replace(/[^a-zA-Z0-9:_-]/g, "").slice(0, 64) || "field";
      const normalizedValue = typeof value === "string"
        ? value.slice(0, 240)
        : Array.isArray(value) || typeof value === "object"
          ? "[redacted-complex-value]"
          : value;
      return [normalizedKey, normalizedValue];
    });

    return Object.fromEntries(sanitizedEntries);
  }

  record(entry: Omit<AuditEntry, "id" | "createdAt">) {
    this.entries.unshift({
      id: `audit-${randomUUID()}`,
      createdAt: new Date().toISOString(),
      ...entry,
      metadata: this.sanitizeMetadata(entry.metadata),
    });
  }

  getByOrganization(organizationId: string) {
    return this.entries.filter((entry) => entry.organizationId === organizationId);
  }
}
