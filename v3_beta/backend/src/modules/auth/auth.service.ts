import { Injectable, UnauthorizedException } from "@nestjs/common";
import type { SessionResponse, TeamDirectoryMember, WorkspaceBootstrapPayload } from "../../../../shared/src";
import { PlatformSecurityConfigService } from "../../platform/platform-security-config.service";
import { PlatformStateService } from "../../platform/platform-state.service";

@Injectable()
export class AuthService {
  constructor(
    private readonly platformState: PlatformStateService,
    private readonly securityConfig: PlatformSecurityConfigService,
  ) {}

  login(identifier: string): SessionResponse {
    if (!this.securityConfig.allowMockAuth) {
      throw new UnauthorizedException("Mock authentication is disabled.");
    }
    const matched = this.platformState.findUserByIdentifier(identifier);
    if (!matched) {
      throw new UnauthorizedException("Invalid login.");
    }
    return this.buildSessionResponse(matched.id);
  }

  getSession(userId?: string | null): SessionResponse {
    return userId ? this.buildSessionResponse(userId) : { user: null, canAccessWorkspace: false, tenantAccessStatus: "suspended" };
  }

  getMockSession(): SessionResponse {
    if (!this.securityConfig.allowMockAuth) {
      return { user: null, canAccessWorkspace: false, tenantAccessStatus: "suspended" };
    }
    return this.buildSessionResponse("user-adjuster-demo");
  }

  getWorkspaceProfiles(actorUserId = "user-adjuster-demo") {
    return this.platformState.listUsersVisibleToUser(actorUserId).map((member) => this.toDirectoryMember(member));
  }

  getWorkspaceBootstrap(userId: string): WorkspaceBootstrapPayload {
    const user = this.platformState.getSessionUser(userId);
    const visibleUsers = this.platformState.listUsersVisibleToUser(userId).map((member) => this.toDirectoryMember(member));
    const teamAdjusters =
      user.userType === "manager"
        ? this.platformState.listAdjustersForManager(userId)
        : this.platformState.listAdjustersForManager(user.managerUserId ?? "user-manager-demo");

    return {
      session: this.buildSessionResponse(userId),
      teamDirectory: this.platformState.listUsersByOrganization(user.organizationId).map((member) => this.toDirectoryMember(member)),
      visibleUsers,
      teamSummary: {
        teamId: user.teamId,
        teamName: user.teamName,
        managerCount: this.platformState
          .listUsersByOrganization(user.organizationId)
          .filter((member) => member.userType === "manager" && member.teamId === user.teamId).length,
        adjusterCount: teamAdjusters.length,
      },
      platformSettings: this.platformState.getPlatformSettings(user.organizationId),
      licenseSummary: this.platformState.getLicenseSummary(user.organizationId),
    };
  }

  private buildSessionResponse(userId: string): SessionResponse {
    const user = this.platformState.getSessionUser(userId);
    const license = this.platformState.getLicenseSummary(user.organizationId);
    const tenantAccessStatus = license.status === "active"
      ? "active"
      : license.status === "payment_pending"
        ? "payment_pending"
        : license.status === "suspended"
          ? "suspended"
          : "provisioning";

    return {
      user,
      canAccessWorkspace: tenantAccessStatus === "active",
      tenantAccessStatus,
    };
  }

  private toDirectoryMember(member: ReturnType<PlatformStateService["getUser"]>): TeamDirectoryMember {
    const manager = member.managerUserId ? this.platformState.getManagerForUser(member.id) : null;
    return {
      id: member.id,
      organizationId: member.organizationId,
      displayName: `${member.firstName} ${member.lastName}`,
      email: member.email,
      loginName: member.loginName,
      roles: [...member.roles],
      identityProvider: member.identityProvider,
      authMode: member.authMode,
      userType: member.userType,
      status: member.status,
      teamId: member.teamId,
      teamName: member.teamName,
      managerUserId: member.managerUserId,
      managerDisplayName: manager ? `${manager.firstName} ${manager.lastName}` : undefined,
      employeeCode: member.employeeCode,
      externalSubject: member.externalSubject,
    };
  }
}
