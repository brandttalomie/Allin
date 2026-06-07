import { Injectable, NotFoundException } from "@nestjs/common";
import type { SessionUser } from "../../../shared/src";
import { buildSeedState, buildSessionUser, type TenantState, type UserRecord } from "./seed";

@Injectable()
export class PlatformStateService {
  private readonly tenants = new Map<string, TenantState>();
  private readonly users = new Map<string, UserRecord>();

  constructor() {
    const seed = buildSeedState();
    seed.tenants.forEach((tenant) => this.tenants.set(tenant.organizationId, structuredClone(tenant)));
    seed.users.forEach((user) => this.users.set(user.id, structuredClone(user)));
  }

  getTenant(organizationId: string) {
    const tenant = this.tenants.get(organizationId);
    if (!tenant) throw new NotFoundException(`Organization ${organizationId} not found`);
    return tenant;
  }

  getUser(userId: string) {
    const user = this.users.get(userId);
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return user;
  }

  getSessionUser(userId: string): SessionUser {
    return buildSessionUser(this.getUser(userId));
  }
}
