import type { TenantLicenseSummary } from "./commercial";

export type WorkspaceRole = "handler" | "manager" | "admin" | "read_only";
export type IdentityProvider = "mock" | "okta" | "windows" | "saml";
export type AuthMode = "mock" | "sso-ready" | "hybrid";
export type TeamMemberStatus = "active" | "demo" | "invited" | "inactive";
export type WorkspaceUserType = "adjuster" | "manager" | "admin" | "read_only";

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  message: string;
  details?: unknown;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface SessionUser {
  id: string;
  organizationId: string;
  email: string;
  loginName: string;
  firstName: string;
  lastName: string;
  displayName: string;
  roles: string[];
  permissions: string[];
  identityProvider: IdentityProvider;
  authMode: AuthMode;
  userType: WorkspaceUserType;
  status: TeamMemberStatus;
  teamId: string;
  teamName: string;
  managerUserId?: string;
  managerDisplayName?: string;
  employeeCode?: string;
  externalSubject?: string;
}

export interface SessionResponse {
  user: SessionUser | null;
  canAccessWorkspace: boolean;
  tenantAccessStatus: "active" | "payment_pending" | "provisioning" | "suspended";
}

export interface WorkspaceBootstrapPayload {
  session: SessionResponse;
  teamDirectory: TeamDirectoryMember[];
  visibleUsers: TeamDirectoryMember[];
  teamSummary: {
    teamId: string;
    teamName: string;
    managerCount: number;
    adjusterCount: number;
  };
  platformSettings: PlatformSettings;
  licenseSummary: TenantLicenseSummary;
}

export interface TeamDirectoryMember {
  id: string;
  organizationId: string;
  displayName: string;
  email: string;
  loginName: string;
  roles: string[];
  identityProvider: IdentityProvider;
  authMode: AuthMode;
  userType: WorkspaceUserType;
  status: TeamMemberStatus;
  teamId: string;
  teamName: string;
  managerUserId?: string;
  managerDisplayName?: string;
  employeeCode?: string;
  externalSubject?: string;
}

export interface AdjusterOverviewSummary {
  member: TeamDirectoryMember;
  activeClaims: number;
  starredClaims: number;
  needsReviewClaims: number;
  averageQuality: number;
  averageTimeToPay: number;
  uploadedReviewCount: number;
  uploadedMonthCount: number;
}

export interface ManagerOverviewPayload {
  team: AdjusterOverviewSummary[];
  wholeTeam: {
    adjusterCount: number;
    activeClaims: number;
    starredClaims: number;
    needsReviewClaims: number;
    averageQuality: number;
    averageTimeToPay: number;
  };
  platformSettings: PlatformSettings;
}

export interface WorkspaceFeatureConfig {
  id: string;
  label: string;
  area: "shared" | "adjuster" | "manager" | "admin";
  enabled: boolean;
  description: string;
}

export interface PlatformSettings {
  organizationId: string;
  identityMode: AuthMode;
  supportedIdentityProviders: IdentityProvider[];
  deploymentMode: "beta-in-memory" | "database-ready";
  dataResidency: "client-controlled";
  licensingModel: "per-seat" | "enterprise";
  selfServeAccess: boolean;
  paymentCollectionMode: "manual-review" | "self-serve-ready";
  provisioningMode: "manual-with-automation-hooks" | "fully-automated-ready";
  workspaceFeatures: WorkspaceFeatureConfig[];
}
