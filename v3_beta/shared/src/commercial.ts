export type TenantSubscriptionStatus = "draft" | "payment_pending" | "active" | "past_due" | "suspended";
export type AccessRequestStatus = "requested" | "quoted" | "payment_received" | "provisioning" | "active";
export type CommercialBillingInterval = "monthly" | "annual" | "enterprise";
export type LicenseProvisioningStage = "request_received" | "payment_verified" | "workspace_provisioned" | "sso_configured" | "team_invited" | "live";
export type RegisteredWorkspaceUserRole = "manager" | "adjuster";
export type CommercialPaymentStatus = "paid" | "refunded" | "failed";
export type CommercialSandboxMode = "seeded" | "sandbox";

export interface LicensePlan {
  id: string;
  name: string;
  billingInterval: CommercialBillingInterval;
  priceLabel: string;
  seatGuidance: string;
  description: string;
  highlights: string[];
  recommended?: boolean;
}

export interface TenantLicenseSummary {
  organizationId: string;
  tenantName: string;
  status: TenantSubscriptionStatus;
  licensingModel: "per-seat" | "enterprise";
  planId: string;
  seatCount: number;
  activeUserCount: number;
  pendingInvites: number;
  provisioningStage: LicenseProvisioningStage;
  accessUrl?: string;
  renewalDate?: string;
  paidThroughDate?: string;
  identityReadiness: string[];
}

export interface AccessRequestRecord {
  id: string;
  organizationId: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  requestedPlanId: string;
  desiredSeatCount: number;
  notes?: string;
  status: AccessRequestStatus;
  createdAt: string;
  paidAt?: string;
  provisionedAt?: string;
}

export interface AccessRequestInput {
  companyName: string;
  contactName: string;
  contactEmail: string;
  requestedPlanId: string;
  desiredSeatCount: number;
  notes?: string;
}

export interface AccessJourneyStep {
  id: string;
  label: string;
  description: string;
}

export interface RegisteredWorkspaceUser {
  id: string;
  organizationId: string;
  displayName: string;
  loginName: string;
  email: string;
  role: RegisteredWorkspaceUserRole;
  accessGranted: boolean;
  invitedBy?: string;
  registeredAt: string;
  lastGrantedAt?: string;
}

export interface CommercialPaymentRecord {
  id: string;
  organizationId: string;
  requestId?: string;
  companyName: string;
  planId: string;
  billingInterval: CommercialBillingInterval;
  status: CommercialPaymentStatus;
  amount: number;
  seatCount: number;
  processedAt: string;
  paidBy: string;
  paymentMethod: "card" | "invoice" | "wire";
}

export interface CommercialMetricPoint {
  monthLabel: string;
  monthStart: string;
  paymentsCollected: number;
  revenue: number;
  paidAccounts: number;
  newWorkspaces: number;
  grantedUsers: number;
  monthlyActiveUsers: number;
  engagementRate: number;
}

export interface CommercialDeveloperOverview {
  totalRevenue18Months: number;
  averageMonthlyRevenue: number;
  currentMonthlyRevenue: number;
  paidAccounts: number;
  activeSubscriptions: number;
  grantedUsers: number;
  monthlyActiveUsers: number;
  averageEngagementRate: number;
  lastPaymentAt?: string;
}

export interface CommercialSandboxState {
  mode: CommercialSandboxMode;
  active: boolean;
  windowMonths: number;
  lastGeneratedAt?: string;
}

export interface AccessPortalPayload {
  plans: LicensePlan[];
  licenseSummary: TenantLicenseSummary;
  accessRequests: AccessRequestRecord[];
  registeredUsers: RegisteredWorkspaceUser[];
  paymentRecords: CommercialPaymentRecord[];
  developerOverview: CommercialDeveloperOverview;
  developerTimeline: CommercialMetricPoint[];
  sandboxState: CommercialSandboxState;
  journey: AccessJourneyStep[];
  accessGrantingRules: string[];
}
