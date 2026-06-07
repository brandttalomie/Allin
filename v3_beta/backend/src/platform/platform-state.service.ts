import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  AccessRequestInput,
  AccessRequestRecord,
  AccessPortalPayload,
  CommercialDeveloperOverview,
  CommercialMetricPoint,
  CommercialPaymentRecord,
  PlatformSettings,
  RegisteredWorkspaceUser,
  SessionUser,
  TenantLicenseSummary,
} from "../../../shared/src";
import { buildSandboxCommercialModel, buildSeedState, buildSessionUser, type TenantState, type UserRecord } from "./seed";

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

  findUserByIdentifier(identifier: string) {
    const normalized = identifier.trim().toLowerCase();
    return [...this.users.values()].find(
      (user) => user.email.toLowerCase() === normalized || user.loginName.toLowerCase() === normalized,
    ) ?? null;
  }

  listUsersByOrganization(organizationId: string): UserRecord[] {
    this.getTenant(organizationId);
    return [...this.users.values()]
      .filter((user) => user.organizationId === organizationId)
      .map((user) => structuredClone(user));
  }

  listUsersVisibleToUser(userId: string): UserRecord[] {
    const actor = this.getUser(userId);
    const orgUsers = this.listUsersByOrganization(actor.organizationId);
    if (actor.roles.includes("admin")) {
      return orgUsers;
    }
    if (actor.roles.includes("manager")) {
      return orgUsers.filter(
        (user) =>
          user.id === actor.id ||
          user.managerUserId === actor.id ||
          user.roles.includes("admin"),
      );
    }
    return orgUsers.filter(
      (user) =>
        user.id === actor.id ||
        user.id === actor.managerUserId ||
        user.roles.includes("admin"),
    );
  }

  listAdjustersForManager(managerUserId: string): UserRecord[] {
    const manager = this.getUser(managerUserId);
    return this.listUsersByOrganization(manager.organizationId).filter((user) => user.managerUserId === managerUserId);
  }

  getManagerForUser(userId: string): UserRecord | null {
    const user = this.getUser(userId);
    return user.managerUserId ? this.getUser(user.managerUserId) : null;
  }

  getPlatformSettings(organizationId: string): PlatformSettings {
    return structuredClone(this.getTenant(organizationId).platformSettings);
  }

  updatePlatformSettings(organizationId: string, next: PlatformSettings): PlatformSettings {
    const tenant = this.getTenant(organizationId);
    tenant.platformSettings = structuredClone(next);
    return structuredClone(tenant.platformSettings);
  }

  getSessionUser(userId: string): SessionUser {
    return buildSessionUser(this.getUser(userId));
  }

  listSessionUsersByOrganization(organizationId: string): SessionUser[] {
    return this.listUsersByOrganization(organizationId).map((user) => buildSessionUser(user));
  }

  getLicenseSummary(organizationId: string): TenantLicenseSummary {
    return structuredClone(this.getTenant(organizationId).licenseSummary);
  }

  updateLicenseSummary(organizationId: string, next: TenantLicenseSummary): TenantLicenseSummary {
    const tenant = this.getTenant(organizationId);
    tenant.licenseSummary = structuredClone(next);
    return structuredClone(tenant.licenseSummary);
  }

  listRegisteredWorkspaceUsers(organizationId: string): RegisteredWorkspaceUser[] {
    const tenant = this.getTenant(organizationId);
    return this.listUsersByOrganization(organizationId).map((user) => ({
      id: user.id,
      organizationId: user.organizationId,
      displayName: `${user.firstName} ${user.lastName}`,
      loginName: user.loginName,
      email: user.email,
      role: user.roles.includes("manager") ? "manager" : "adjuster",
      accessGranted: tenant.licenseSummary.status === "active",
      invitedBy: user.managerUserId ?? "system",
      registeredAt: "2026-03-15T13:00:00.000Z",
      lastGrantedAt: tenant.licenseSummary.status === "active" ? "2026-03-17T11:00:00.000Z" : undefined,
    }));
  }

  listPaymentRecords(organizationId: string): CommercialPaymentRecord[] {
    return structuredClone(this.getTenant(organizationId).paymentRecords);
  }

  getDeveloperOverview(organizationId: string): CommercialDeveloperOverview {
    return structuredClone(this.getTenant(organizationId).developerOverview);
  }

  getDeveloperTimeline(organizationId: string): CommercialMetricPoint[] {
    return structuredClone(this.getTenant(organizationId).developerTimeline);
  }

  generateSandboxCommercialData(organizationId: string) {
    const tenant = this.getTenant(organizationId);
    const sandbox = buildSandboxCommercialModel(Math.floor(Math.random() * 8) + 1);
    tenant.paymentRecords = structuredClone(sandbox.paymentRecords);
    tenant.developerTimeline = structuredClone(sandbox.developerTimeline);
    tenant.developerOverview = structuredClone(sandbox.developerOverview);
    tenant.sandboxState = structuredClone(sandbox.sandboxState);
    return this.getAccessPortalPayload(organizationId);
  }

  getAccessPortalPayload(organizationId: string): AccessPortalPayload {
    const tenant = this.getTenant(organizationId);
    return {
      plans: structuredClone(tenant.licensePlans),
      licenseSummary: structuredClone(tenant.licenseSummary),
      accessRequests: structuredClone(tenant.accessRequests),
      registeredUsers: this.listRegisteredWorkspaceUsers(organizationId),
      paymentRecords: structuredClone(tenant.paymentRecords),
      developerOverview: structuredClone(tenant.developerOverview),
      developerTimeline: structuredClone(tenant.developerTimeline),
      sandboxState: structuredClone(tenant.sandboxState),
      journey: [
        {
          id: "request",
          label: "Request workspace",
          description: "The buyer selects a plan, seat range, and deployment profile.",
        },
        {
          id: "payment",
          label: "Payment confirmed",
          description: "Commercial approval or invoice confirmation unlocks provisioning.",
        },
        {
          id: "provisioning",
          label: "Tenant provisioned",
          description: "The tenant, access URL, identity settings, and starter team shell are created.",
        },
        {
          id: "access",
          label: "Manager access granted",
          description: "The named manager receives access details, onboarding steps, and invitation controls.",
        },
      ],
      accessGrantingRules: [
        "Payment receipt should move the tenant from payment pending into provisioning.",
        "Provisioning should create the workspace URL, tenant record, and starter admin/manager profile.",
        "Access should be granted only after identity mode and seat count are attached to the tenant.",
        "Managers should receive invitation controls for their adjusters once provisioning is complete.",
      ],
    };
  }

  createAccessRequest(organizationId: string, input: AccessRequestInput): AccessRequestRecord {
    const tenant = this.getTenant(organizationId);
    const request: AccessRequestRecord = {
      id: `access-request-${Date.now()}`,
      organizationId,
      companyName: input.companyName.trim(),
      contactName: input.contactName.trim(),
      contactEmail: input.contactEmail.trim(),
      requestedPlanId: input.requestedPlanId,
      desiredSeatCount: input.desiredSeatCount,
      notes: input.notes?.trim() || undefined,
      status: "requested",
      createdAt: new Date().toISOString(),
    };
    tenant.accessRequests.unshift(structuredClone(request));
    tenant.licenseSummary = {
      ...tenant.licenseSummary,
      tenantName: request.companyName,
      planId: request.requestedPlanId,
      seatCount: request.desiredSeatCount,
      status: "payment_pending",
      provisioningStage: "request_received",
    };
    tenant.sandboxState = {
      ...tenant.sandboxState,
      mode: "seeded",
      active: false,
    };
    return structuredClone(request);
  }

  activateAccessRequest(organizationId: string, requestId: string): AccessRequestRecord {
    const tenant = this.getTenant(organizationId);
    const request = tenant.accessRequests.find((entry) => entry.id === requestId);
    if (!request) throw new NotFoundException(`Access request ${requestId} not found`);
    request.status = "active";
    request.paidAt = request.paidAt ?? new Date().toISOString();
    request.provisionedAt = new Date().toISOString();
    tenant.licenseSummary = {
      ...tenant.licenseSummary,
      tenantName: request.companyName,
      planId: request.requestedPlanId,
      seatCount: request.desiredSeatCount,
      status: "active",
      provisioningStage: "live",
      paidThroughDate: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().slice(0, 10),
      accessUrl: tenant.licenseSummary.accessUrl ?? `https://${organizationId}.allin.local`,
    };
    const plan = tenant.licensePlans.find((entry) => entry.id === request.requestedPlanId);
    const paymentAmount = !plan
      ? 0
      : plan.id === "plan-individual"
        ? 40
        : plan.id === "plan-operations-pro"
          ? request.desiredSeatCount * 69 * 12
          : plan.id === "plan-enterprise-mode"
            ? request.desiredSeatCount * 111 * 12
            : 18500;
    tenant.paymentRecords.unshift({
      id: `payment-${Date.now()}`,
      organizationId,
      requestId: request.id,
      companyName: request.companyName,
      planId: request.requestedPlanId,
      billingInterval: plan?.billingInterval ?? "monthly",
      status: "paid",
      amount: paymentAmount,
      seatCount: request.desiredSeatCount,
      processedAt: request.paidAt,
      paidBy: request.contactEmail,
      paymentMethod: "invoice",
    });
    const currentMonth = new Date(request.paidAt).toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
    const timelinePoint = tenant.developerTimeline.find((entry) => entry.monthLabel === currentMonth) ?? tenant.developerTimeline[tenant.developerTimeline.length - 1];
    if (timelinePoint) {
      timelinePoint.paymentsCollected += 1;
      timelinePoint.revenue += tenant.paymentRecords[0].amount;
      timelinePoint.paidAccounts += 1;
      timelinePoint.newWorkspaces += 1;
      timelinePoint.grantedUsers = Math.max(timelinePoint.grantedUsers, tenant.licenseSummary.activeUserCount);
      timelinePoint.monthlyActiveUsers = Math.max(timelinePoint.monthlyActiveUsers, Math.round(timelinePoint.grantedUsers * 0.72));
      timelinePoint.engagementRate = Number(((timelinePoint.monthlyActiveUsers / Math.max(timelinePoint.grantedUsers, 1)) * 100).toFixed(1));
    }
    tenant.developerOverview = {
      totalRevenue18Months: tenant.developerTimeline.reduce((sum, entry) => sum + entry.revenue, 0),
      averageMonthlyRevenue: Number((tenant.developerTimeline.reduce((sum, entry) => sum + entry.revenue, 0) / tenant.developerTimeline.length).toFixed(0)),
      currentMonthlyRevenue: tenant.developerTimeline[tenant.developerTimeline.length - 1]?.revenue ?? 0,
      paidAccounts: tenant.developerTimeline[tenant.developerTimeline.length - 1]?.paidAccounts ?? 0,
      activeSubscriptions: tenant.developerTimeline[tenant.developerTimeline.length - 1]?.paidAccounts ?? 0,
      grantedUsers: tenant.licenseSummary.activeUserCount,
      monthlyActiveUsers: tenant.developerTimeline[tenant.developerTimeline.length - 1]?.monthlyActiveUsers ?? tenant.licenseSummary.activeUserCount,
      averageEngagementRate: Number((tenant.developerTimeline.reduce((sum, entry) => sum + entry.engagementRate, 0) / tenant.developerTimeline.length).toFixed(1)),
      lastPaymentAt: request.paidAt,
    };
    tenant.sandboxState = {
      ...tenant.sandboxState,
      mode: "seeded",
      active: false,
      lastGeneratedAt: undefined,
    };
    return structuredClone(request);
  }
}
