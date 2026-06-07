import { Injectable } from "@nestjs/common";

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

  record(entry: Omit<AuditEntry, "id" | "createdAt">) {
    this.entries.unshift({
      id: `audit-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
      ...entry,
    });
  }

  getByOrganization(organizationId: string) {
    return this.entries.filter((entry) => entry.organizationId === organizationId);
  }
}
