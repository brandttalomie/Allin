import type {
  AccessRequestRecord,
  CannedPhrase,
  ClaimRecord,
  CommercialDeveloperOverview,
  CommercialMetricPoint,
  CommercialPaymentRecord,
  CommercialSandboxState,
  DashboardAnalyticsConfig,
  DashboardSentimentPoint,
  IdentityProvider,
  LicensePlan,
  PlatformSettings,
  TenantLicenseSummary,
  UserDashboardLayout,
  ManagerHint,
  ManagerMetricDefinition,
  ManagerThresholds,
  NoteTemplate,
  UploadReviewRecord,
  WorkspaceRole,
  WorkspaceUserType,
  AuthMode,
  TeamMemberStatus,
} from "../../../shared/src";
import { ROLE_PERMISSIONS } from "../../../shared/src";
import { buildDefaultDashboardConfig, buildDefaultDashboardTools, buildDefaultMetricDefinitions, buildDefaultSteps } from "./backend-analytics";

export interface ManagerCommentRecord {
  id: string;
  organizationId: string;
  target: string;
  body: string;
  createdAt: string;
  actorUserId: string;
}

export interface ManagerTaskRecord {
  id: string;
  organizationId: string;
  title: string;
  owner: string;
  dueDate: string;
  completed: boolean;
  createdAt: string;
}

export interface TenantState {
  organizationId: string;
  platformSettings: PlatformSettings;
  thresholds: ManagerThresholds;
  dashboardConfig: DashboardAnalyticsConfig;
  metricDefinitions: ManagerMetricDefinition[];
  userDashboardLayouts: Record<string, UserDashboardLayout>;
  dashboardSentimentSeries: DashboardSentimentPoint[];
  licensePlans: LicensePlan[];
  licenseSummary: TenantLicenseSummary;
  accessRequests: AccessRequestRecord[];
  paymentRecords: CommercialPaymentRecord[];
  developerOverview: CommercialDeveloperOverview;
  developerTimeline: CommercialMetricPoint[];
  sandboxState: CommercialSandboxState;
  hints: ManagerHint[];
  uploadRecords: UploadReviewRecord[];
  comments: ManagerCommentRecord[];
  tasks: ManagerTaskRecord[];
  noteTemplate: NoteTemplate;
  cannedPhrases: CannedPhrase[];
  claims: ClaimRecord[];
}

export interface UserRecord {
  id: string;
  organizationId: string;
  email: string;
  loginName: string;
  firstName: string;
  lastName: string;
  roles: WorkspaceRole[];
  userType: WorkspaceUserType;
  status: TeamMemberStatus;
  teamId: string;
  teamName: string;
  managerUserId?: string;
  employeeCode?: string;
  externalSubject?: string;
  identityProvider: IdentityProvider;
  authMode: AuthMode;
}

export interface SeedState {
  tenants: TenantState[];
  users: UserRecord[];
}

function buildCommercialMonthWindow(windowMonths = 18, anchor = new Date("2026-03-01T00:00:00.000Z")) {
  return Array.from({ length: windowMonths }, (_, index) => {
    const monthDate = new Date(anchor.getFullYear(), anchor.getMonth() - (windowMonths - 1 - index), 1);
    return {
      monthLabel: monthDate.toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }),
      monthStart: monthDate.toISOString().slice(0, 10),
      index,
    };
  });
}

function summarizeCommercialTimeline(
  timeline: CommercialMetricPoint[],
  paymentRecords: CommercialPaymentRecord[],
): CommercialDeveloperOverview {
  const totalRevenue18Months = timeline.reduce((sum, point) => sum + point.revenue, 0);
  const averageEngagementRate = timeline.length
    ? Number((timeline.reduce((sum, point) => sum + point.engagementRate, 0) / timeline.length).toFixed(1))
    : 0;
  const latestPoint = timeline[timeline.length - 1];

  return {
    totalRevenue18Months,
    averageMonthlyRevenue: timeline.length ? Number((totalRevenue18Months / timeline.length).toFixed(0)) : 0,
    currentMonthlyRevenue: latestPoint?.revenue ?? 0,
    paidAccounts: latestPoint?.paidAccounts ?? 0,
    activeSubscriptions: latestPoint?.paidAccounts ?? 0,
    grantedUsers: latestPoint?.grantedUsers ?? 0,
    monthlyActiveUsers: latestPoint?.monthlyActiveUsers ?? 0,
    averageEngagementRate,
    lastPaymentAt: paymentRecords[0]?.processedAt,
  };
}

export function buildSandboxCommercialModel(seed = 4) {
  const monthWindow = buildCommercialMonthWindow();
  const planRotation = ["plan-individual", "plan-operations-pro", "plan-enterprise-adapt", "plan-enterprise-mode"] as const;
  const companyNames = [
    "Harbor Mutual",
    "Summit Casualty",
    "Blue Ridge Claims",
    "Pioneer Property Group",
    "Northline Indemnity",
    "Lakefront Risk",
    "Crown Policy Services",
    "Beacon Regional",
  ];

  const timeline = monthWindow.map((month, index) => {
    const seasonality = Math.sin((index + seed) / 2.8);
    const growth = 4 + index;
    const paymentsCollected = Math.max(2, Math.round(growth + seasonality * 2));
    const paidAccounts = Math.max(3, Math.round(8 + index * 0.8 + seasonality));
    const newWorkspaces = Math.max(1, Math.round(paymentsCollected * 0.55));
    const grantedUsers = Math.round(paidAccounts * (7 + ((index + seed) % 4)));
    const monthlyActiveUsers = Math.round(grantedUsers * (0.62 + (((index + seed) % 5) * 0.035)));
    const engagementRate = Number(((monthlyActiveUsers / Math.max(grantedUsers, 1)) * 100).toFixed(1));
    const revenue = Math.round(
      paymentsCollected * 5400
      + paidAccounts * 2900
      + ((index + seed) % 3 === 0 ? 9000 : 0),
    );

    return {
      monthLabel: month.monthLabel,
      monthStart: month.monthStart,
      paymentsCollected,
      revenue,
      paidAccounts,
      newWorkspaces,
      grantedUsers,
      monthlyActiveUsers,
      engagementRate,
    } satisfies CommercialMetricPoint;
  });

  const paymentRecords = monthWindow.flatMap((month, monthIndex) => {
    const recordCount = Math.max(1, Math.min(4, Math.round(1 + (monthIndex % 4))));
    return Array.from({ length: recordCount }, (_, recordIndex) => {
      const planId = planRotation[(monthIndex + recordIndex) % planRotation.length];
      const seatCount = planId === "plan-enterprise-adapt"
        ? 90 + ((monthIndex + recordIndex) % 4) * 25
        : planId === "plan-enterprise-mode"
          ? 32 + ((monthIndex + recordIndex) % 5) * 9
          : planId === "plan-operations-pro"
            ? 14 + ((monthIndex + recordIndex) % 6) * 4
            : 1;
      const amount = planId === "plan-enterprise-adapt"
        ? 18500 + ((monthIndex + recordIndex) % 4) * 3200
        : planId === "plan-enterprise-mode"
          ? seatCount * 111 * 12
          : planId === "plan-operations-pro"
            ? seatCount * 69 * 12
            : 40;
      const companyName = companyNames[(monthIndex + recordIndex) % companyNames.length];

      return {
        id: `sandbox-payment-${monthIndex + 1}-${recordIndex + 1}`,
        organizationId: "org-1",
        requestId: `sandbox-request-${monthIndex + 1}-${recordIndex + 1}`,
        companyName,
        planId,
        billingInterval: planId === "plan-enterprise-adapt" ? "enterprise" : planId === "plan-individual" ? "monthly" : "annual",
        status: "paid",
        amount,
        seatCount,
        processedAt: `${month.monthStart}T${String(9 + recordIndex).padStart(2, "0")}:15:00.000Z`,
        paidBy: `buyer${monthIndex + 1}.${recordIndex + 1}@${companyName.toLowerCase().replace(/[^a-z]/g, "")}.example`,
        paymentMethod: recordIndex % 3 === 0 ? "invoice" : recordIndex % 2 === 0 ? "wire" : "card",
      } satisfies CommercialPaymentRecord;
    });
  }).sort((left, right) => new Date(right.processedAt).getTime() - new Date(left.processedAt).getTime());

  return {
    paymentRecords,
    developerTimeline: timeline,
    developerOverview: summarizeCommercialTimeline(timeline, paymentRecords),
    sandboxState: {
      mode: "sandbox",
      active: true,
      windowMonths: 18,
      lastGeneratedAt: new Date("2026-03-21T12:00:00.000Z").toISOString(),
    } satisfies CommercialSandboxState,
  };
}

export function buildSeedState(): SeedState {
  const platformSettings: PlatformSettings = {
    organizationId: "org-1",
    identityMode: "hybrid",
    supportedIdentityProviders: ["mock", "okta", "windows", "saml"],
    deploymentMode: "database-ready",
    dataResidency: "client-controlled",
    licensingModel: "per-seat",
    selfServeAccess: true,
    paymentCollectionMode: "manual-review",
    provisioningMode: "manual-with-automation-hooks",
    workspaceFeatures: [
      { id: "dashboard", label: "Dashboard", area: "adjuster", enabled: true, description: "Claims operating dashboard for handlers." },
      { id: "intake", label: "Intake", area: "adjuster", enabled: true, description: "Guided intake and field-note generation." },
      { id: "claims", label: "Claims", area: "adjuster", enabled: true, description: "Claim workflow execution and file-note generation." },
      { id: "claims-browser", label: "Claims Browser", area: "adjuster", enabled: true, description: "Sorted claim briefing and workload review." },
      { id: "manager", label: "Manager Dashboard", area: "manager", enabled: true, description: "Team command center, uploads, controls, and insight workflows." },
      { id: "integrations", label: "Integrations", area: "admin", enabled: false, description: "Carrier system mapping, adapters, and future external feeds." },
    ],
  };

  const licensePlans: LicensePlan[] = [
    {
      id: "plan-individual",
      name: "Individual",
      billingInterval: "monthly",
      priceLabel: "$40 / month",
      seatGuidance: "1 user",
      description: "Entry access for an individual adjuster who needs the checklist, canned notes, and core dashboard tools in one place.",
      highlights: ["Claims checklist workspace", "Generated file notes", "Dashboard access", "Core claim browser"],
    },
    {
      id: "plan-operations-pro",
      name: "Operations Pro",
      billingInterval: "annual",
      priceLabel: "$69 / user / month billed annually",
      seatGuidance: "15-75 users",
      description: "Adds stronger multi-team oversight, richer analytics, and SaaS-ready provisioning hooks.",
      highlights: ["Team dashboards", "Quality and NPS uploads", "Tenant-level controls", "Provisioning workflow"],
      recommended: true,
    },
    {
      id: "plan-enterprise-adapt",
      name: "Enterprise Adapt",
      billingInterval: "enterprise",
      priceLabel: "Custom pricing",
      seatGuidance: "75+ users",
      description: "Customization-first enterprise rollout for carriers that need tailored workflows, integrations, and deployment support.",
      highlights: ["Custom business fit", "Guidewire and system planning", "Custom workflow design", "Commercial onboarding support"],
    },
    {
      id: "plan-enterprise-mode",
      name: "Enterprise Mode",
      billingInterval: "annual",
      priceLabel: "$111 / user / month billed annually",
      seatGuidance: "25-150 users",
      description: "Scaled enterprise operating mode with premium oversight, broader rollouts, and higher-touch enablement.",
      highlights: ["Advanced manager analytics", "Expanded provisioning support", "Premium reporting", "Enterprise operating controls"],
    },
  ];

  const licenseSummary: TenantLicenseSummary = {
    organizationId: "org-1",
    tenantName: "AllIn Demo Carrier",
    status: "active",
    licensingModel: "per-seat",
    planId: "plan-operations-pro",
    seatCount: 12,
    activeUserCount: 4,
    pendingInvites: 2,
    provisioningStage: "live",
    accessUrl: "https://demo.allin.local/workspace",
    renewalDate: "2027-03-31",
    paidThroughDate: "2026-04-30",
    identityReadiness: ["Mock login enabled", "Okta mapping prepared", "Windows login mapping prepared"],
  };

  const accessRequests: AccessRequestRecord[] = [
    {
      id: "access-request-1001",
      organizationId: "org-1",
      companyName: "AllIn Demo Carrier",
      contactName: "Morgan Manager",
      contactEmail: "morgan.manager@allin.demo",
      requestedPlanId: "plan-operations-pro",
      desiredSeatCount: 12,
      notes: "Demo carrier tenant seeded for SaaS licensing workflow testing.",
      status: "active",
      createdAt: "2026-03-15T13:00:00.000Z",
      paidAt: "2026-03-16T09:30:00.000Z",
      provisionedAt: "2026-03-17T11:00:00.000Z",
    },
  ];

  const paymentRecords: CommercialPaymentRecord[] = [
    {
      id: "payment-1001",
      organizationId: "org-1",
      requestId: "access-request-1001",
      companyName: "AllIn Demo Carrier",
      planId: "plan-operations-pro",
      billingInterval: "annual",
      status: "paid",
      amount: 9936,
      seatCount: 12,
      processedAt: "2026-03-16T09:30:00.000Z",
      paidBy: "morgan.manager@allin.demo",
      paymentMethod: "invoice",
    },
  ];

  const developerTimeline: CommercialMetricPoint[] = buildCommercialMonthWindow().map((month, index) => {
    const revenue = Math.round(18000 + index * 1650 + Math.sin(index / 2.4) * 2200);
    const paidAccounts = Math.round(6 + index * 0.8 + Math.cos(index / 3.2));
    const grantedUsers = Math.round(paidAccounts * (7 + (index % 3)));
    const monthlyActiveUsers = Math.round(grantedUsers * (0.64 + ((index % 4) * 0.04)));
    return {
      monthLabel: month.monthLabel,
      monthStart: month.monthStart,
      paymentsCollected: Math.max(2, Math.round(4 + index * 0.45 + Math.cos(index / 2.2))),
      revenue,
      paidAccounts,
      newWorkspaces: Math.max(1, Math.round(2 + index * 0.18 + Math.sin(index / 3))),
      grantedUsers,
      monthlyActiveUsers,
      engagementRate: Number(((monthlyActiveUsers / Math.max(grantedUsers, 1)) * 100).toFixed(1)),
    };
  });

  const developerOverview = summarizeCommercialTimeline(developerTimeline, paymentRecords);

  const tenant: TenantState = {
    organizationId: "org-1",
    platformSettings,
    thresholds: {
      contact: { green: 1, yellow: 2, target: 1 },
      inspection: { green: 2, yellow: 4, target: 3 },
      payment: { green: 5, yellow: 10, target: 7 },
      cycle: { green: 14, yellow: 30, target: 21 },
      quality: { green: 90, yellow: 75, target: 85 },
      nps: { green: 90, yellow: 75, target: 85 },
      stageMix: { green: 3, yellow: 7, target: 5 },
      palette: { green: "#15803d", yellow: "#b7791f", red: "#c0392b" },
    },
    dashboardConfig: buildDefaultDashboardConfig(),
    dashboardSentimentSeries: [
      { label: "Apr 25", promoters: 7, detractors: 3 },
      { label: "May 25", promoters: 8, detractors: 2 },
      { label: "Jun 25", promoters: 6, detractors: 4 },
      { label: "Jul 25", promoters: 9, detractors: 2 },
      { label: "Aug 25", promoters: 10, detractors: 2 },
      { label: "Sep 25", promoters: 7, detractors: 4 },
      { label: "Oct 25", promoters: 8, detractors: 2 },
      { label: "Nov 25", promoters: 9, detractors: 3 },
      { label: "Dec 25", promoters: 11, detractors: 2 },
      { label: "Jan 26", promoters: 7, detractors: 4 },
      { label: "Feb 26", promoters: 10, detractors: 3 },
      { label: "Mar 26", promoters: 12, detractors: 2 },
    ],
    licensePlans,
    licenseSummary,
    accessRequests,
    paymentRecords,
    developerOverview,
    developerTimeline,
    sandboxState: {
      mode: "seeded",
      active: false,
      windowMonths: 18,
    },
    metricDefinitions: buildDefaultMetricDefinitions(),
    userDashboardLayouts: {
      "user-adjuster-demo": {
        userId: "user-adjuster-demo",
        tools: buildDefaultDashboardTools(),
        updatedAt: new Date().toISOString(),
      },
      "user-adjuster-taylor": {
        userId: "user-adjuster-taylor",
        tools: buildDefaultDashboardTools(),
        updatedAt: new Date().toISOString(),
      },
      "user-adjuster-emma": {
        userId: "user-adjuster-emma",
        tools: buildDefaultDashboardTools(),
        updatedAt: new Date().toISOString(),
      },
      "user-manager-demo": {
        userId: "user-manager-demo",
        tools: buildDefaultDashboardTools(),
        updatedAt: new Date().toISOString(),
      },
    },
    hints: [
      {
        id: "hint-water-assignment",
        organizationId: "org-1",
        lossType: "water",
        stepKey: "assignment",
        body: "Verify mitigation involvement and confirm policy review before setting the handling plan.",
        updatedAt: "2026-03-19T12:00:00.000Z",
      },
      {
        id: "hint-water-contact",
        organizationId: "org-1",
        lossType: "water",
        stepKey: "contact",
        body: "Confirm mitigation status, explain drying expectations, and set the next check-in date while the insured is on the phone.",
        updatedAt: "2026-03-19T12:00:00.000Z",
      },
      {
        id: "hint-wind-inspection",
        organizationId: "org-1",
        lossType: "wind",
        stepKey: "inspection",
        body: "Verify whether temporary repairs were completed and confirm all affected elevations before the inspection note is finalized.",
        updatedAt: "2026-03-19T12:05:00.000Z",
      },
      {
        id: "hint-hail-resolution",
        organizationId: "org-1",
        lossType: "hail",
        stepKey: "resolution",
        body: "Document how pricing was explained and whether any supplements remain likely before the claim is marked closure ready.",
        updatedAt: "2026-03-19T12:10:00.000Z",
      },
    ],
    uploadRecords: [
      {
        qualityScore: 58,
        managerComment: "Late contact and weak documentation caused rework and manager escalation.",
        npsScore: 3,
        customerComment: "No one called quickly and I had to repeat my story several times.",
        monthLabel: "Apr 25",
        reviewerName: "Claims Handler",
        reviewerLogin: "alan.adjuster",
        reviewerEmail: "alan.adjuster@allin.demo",
        timeToPayDays: 18,
      },
      {
        qualityScore: 95,
        managerComment: "Excellent ownership, clear notes, and strong expectation setting with the insured.",
        npsScore: 10,
        customerComment: "Fast communication and clear updates made the process easy to understand.",
        monthLabel: "May 25",
        reviewerName: "Taylor Bennett",
        reviewerLogin: "taylor.bennett",
        reviewerEmail: "taylor.bennett@allin.demo",
        timeToPayDays: 8,
      },
      {
        qualityScore: 62,
        managerComment: "Coverage explanation was weak and estimate follow-up was delayed.",
        npsScore: 5,
        customerComment: "I did not understand the payment decision and felt the process was slow.",
        monthLabel: "Jun 25",
        reviewerName: "Emma Lawson",
        reviewerLogin: "emma.lawson",
        reviewerEmail: "emma.lawson@allin.demo",
        timeToPayDays: 16,
      },
      {
        qualityScore: 94,
        managerComment: "Strong inspection summary and proactive next-step communication.",
        npsScore: 9,
        customerComment: "The adjuster was professional and kept me informed.",
        monthLabel: "Jul 25",
        reviewerName: "Alan Adjuster",
        reviewerLogin: "alan.adjuster",
        reviewerEmail: "alan.adjuster@allin.demo",
        timeToPayDays: 9,
      },
      {
        qualityScore: 97,
        managerComment: "Very strong file note quality, claim planning, and customer empathy.",
        npsScore: 10,
        customerComment: "Everything was clearly explained and handled quickly.",
        monthLabel: "Aug 25",
        reviewerName: "Alan Adjuster",
        reviewerLogin: "alan.adjuster",
        reviewerEmail: "alan.adjuster@allin.demo",
        timeToPayDays: 7,
      },
      {
        qualityScore: 58,
        managerComment: "Late contact and weak documentation caused rework and manager escalation.",
        npsScore: 3,
        customerComment: "No one called quickly and I had to repeat my story several times.",
        monthLabel: "Jan 26",
        reviewerName: "Emma Lawson",
        reviewerLogin: "emma.lawson",
        reviewerEmail: "emma.lawson@allin.demo",
        timeToPayDays: 19,
      },
      {
        qualityScore: 95,
        managerComment: "Excellent ownership, clear notes, and strong expectation setting with the insured.",
        npsScore: 10,
        customerComment: "Fast communication and clear updates made the process easy to understand.",
        monthLabel: "Jan 26",
        reviewerName: "Alan Adjuster",
        reviewerLogin: "alan.adjuster",
        reviewerEmail: "alan.adjuster@allin.demo",
        timeToPayDays: 8,
      },
      {
        qualityScore: 62,
        managerComment: "Coverage explanation was weak and estimate follow-up was delayed.",
        npsScore: 5,
        customerComment: "I did not understand the payment decision and felt the process was slow.",
        monthLabel: "Feb 26",
        reviewerName: "Taylor Bennett",
        reviewerLogin: "taylor.bennett",
        reviewerEmail: "taylor.bennett@allin.demo",
        timeToPayDays: 15,
      },
      {
        qualityScore: 94,
        managerComment: "Strong inspection summary and proactive next-step communication.",
        npsScore: 9,
        customerComment: "The adjuster was professional and kept me informed.",
        monthLabel: "Feb 26",
        reviewerName: "Alan Adjuster",
        reviewerLogin: "alan.adjuster",
        reviewerEmail: "alan.adjuster@allin.demo",
        timeToPayDays: 9,
      },
      {
        qualityScore: 97,
        managerComment: "Very strong file note quality, claim planning, and customer empathy.",
        npsScore: 10,
        customerComment: "Everything was clearly explained and handled quickly.",
        monthLabel: "Mar 26",
        reviewerName: "Alan Adjuster",
        reviewerLogin: "alan.adjuster",
        reviewerEmail: "alan.adjuster@allin.demo",
        timeToPayDays: 7,
      },
    ],
    comments: [],
    tasks: [],
    noteTemplate: {
      intro: "Initial file review completed based on current claim information.",
      transition: "Handling activity completed to date includes the following:",
      closing: "File remains in active handling with the next action documented above.",
    },
    cannedPhrases: [
      { lossType: "all", checklistItemKey: "ack-assignment", canned: "Reviewed the assignment details and confirmed file ownership." },
      { lossType: "all", checklistItemKey: "verify-coverages", canned: "Verified the applicable coverages and available limits for the reported loss." },
      { lossType: "all", checklistItemKey: "set-plan", canned: "Established the initial handling plan and documented immediate next steps." },
      { lossType: "all", checklistItemKey: "attempt-contact", canned: "Completed or attempted initial contact with the insured." },
      { lossType: "all", checklistItemKey: "discussed-process", canned: "Explained the claim process, expectations, and next steps to the insured." },
      { lossType: "all", checklistItemKey: "captured-concerns", canned: "Captured the insured's questions, concerns, and service expectations." },
    ],
    claims: [
      {
        id: "claim-1001",
        organizationId: "org-1",
        assignedUserId: "user-adjuster-demo",
        assignedDisplayName: "Alan Adjuster",
        claimNumber: "CLM-2026-1001",
        policyNumber: "POL-884512",
        policyInceptionDate: "2026-02-20",
        insuredName: "Sarah Whitman",
        lossType: "water",
        policyType: "HO-3",
        status: "open",
        closureCode: "",
        lossDate: "2026-03-08",
        notificationDate: "2026-03-09",
        assignmentDate: "2026-03-09",
        contactDate: "2026-03-09",
        inspectionDate: "2026-03-10",
        paymentDate: "2026-03-14",
        phone: "(704) 555-0182",
        email: "sarah.whitman@email.com",
        address: "2817 Maple Grove Rd, Charlotte, NC",
        description: "Kitchen supply line failed overnight with water damage to cabinets and flooring.",
        concerns: "Insured is concerned about mold and preserving contents.",
        nextAction: "Confirm mitigation invoice and finalize repair scope.",
        starred: true,
        underReview: false,
        featured: true,
        featuredTag: "Documentation",
        featuredReason: "Strong handling cadence and clear file documentation.",
        limits: { covA: "$350,000", covB: "$35,000", covC: "$175,000", covD: "$70,000" },
        steps: buildDefaultSteps(),
        pinnedNotes: [
          {
            id: "note-1",
            body: "Pinned note: insured wants every update by text before 4 PM local time.",
            createdAt: "2026-03-19T11:00:00.000Z",
          },
        ],
        actionItems: [
          {
            id: "action-1",
            text: "Confirm final mitigation invoice",
            dueDate: "2026-03-20",
            completed: false,
            createdAt: "2026-03-19T12:00:00.000Z",
          },
        ],
        history: [],
        createdAt: "2026-03-19T10:00:00.000Z",
        updatedAt: "2026-03-19T12:30:00.000Z",
      },
      {
        id: "claim-1002",
        organizationId: "org-1",
        assignedUserId: "user-adjuster-taylor",
        assignedDisplayName: "Taylor Bennett",
        claimNumber: "CLM-2026-1002",
        policyNumber: "POL-884877",
        policyInceptionDate: "2026-02-15",
        insuredName: "Marcus Holloway",
        lossType: "wind",
        policyType: "HO-5",
        status: "pending",
        closureCode: "",
        lossDate: "2026-03-12",
        notificationDate: "2026-03-12",
        assignmentDate: "2026-03-12",
        contactDate: "2026-03-13",
        inspectionDate: "",
        paymentDate: "",
        phone: "(980) 555-0110",
        email: "mholloway@email.com",
        address: "913 Cedar Hill Dr, Concord, NC",
        description: "Wind event reportedly damaged roof shingles and fencing.",
        concerns: "Insured wants temporary repairs confirmed before weekend storms.",
        nextAction: "Lock inspection date and verify temporary repair status.",
        starred: true,
        underReview: false,
        featured: false,
        limits: { covA: "$420,000", covB: "$42,000", covC: "$210,000", covD: "$84,000" },
        steps: buildDefaultSteps(),
        pinnedNotes: [],
        actionItems: [
          {
            id: "action-2",
            text: "Confirm emergency tarp availability",
            dueDate: "2026-03-21",
            completed: false,
            createdAt: "2026-03-19T12:20:00.000Z",
          },
        ],
        history: [],
        createdAt: "2026-03-19T10:05:00.000Z",
        updatedAt: "2026-03-19T11:45:00.000Z",
      },
    ],
  };

  return {
    tenants: [tenant],
    users: [
      buildUserRecord({
        id: "user-manager-demo",
        email: "morgan.manager@allin.demo",
        loginName: "morgan.manager",
        firstName: "Morgan",
        lastName: "Manager",
        roles: ["manager"],
        userType: "manager",
        employeeCode: "MGR-001",
        externalSubject: "okta|morgan.manager",
      }),
      buildUserRecord({
        id: "user-adjuster-demo",
        email: "alan.adjuster@allin.demo",
        loginName: "alan.adjuster",
        firstName: "Alan",
        lastName: "Adjuster",
        roles: ["handler"],
        userType: "adjuster",
        managerUserId: "user-manager-demo",
        employeeCode: "ADJ-101",
        externalSubject: "okta|alan.adjuster",
      }),
      buildUserRecord({
        id: "user-adjuster-taylor",
        email: "taylor.bennett@allin.demo",
        loginName: "taylor.bennett",
        firstName: "Taylor",
        lastName: "Bennett",
        roles: ["handler"],
        userType: "adjuster",
        managerUserId: "user-manager-demo",
        employeeCode: "ADJ-102",
        externalSubject: "okta|taylor.bennett",
      }),
      buildUserRecord({
        id: "user-adjuster-emma",
        email: "emma.lawson@allin.demo",
        loginName: "emma.lawson",
        firstName: "Emma",
        lastName: "Lawson",
        roles: ["handler"],
        userType: "adjuster",
        managerUserId: "user-manager-demo",
        employeeCode: "ADJ-103",
        externalSubject: "windows|emma.lawson",
      }),
      buildUserRecord({
        id: "user-admin-demo",
        email: "platform.admin@claimsv3.local",
        loginName: "platform.admin",
        firstName: "Platform",
        lastName: "Admin",
        roles: ["admin"],
        userType: "admin",
        employeeCode: "ADM-001",
        externalSubject: "okta|platform.admin",
      }),
    ],
  };
}

function buildUserRecord(input: {
  id: string;
  email: string;
  loginName: string;
  firstName: string;
  lastName: string;
  roles: WorkspaceRole[];
  userType: WorkspaceUserType;
  managerUserId?: string;
  employeeCode?: string;
  externalSubject?: string;
}): UserRecord {
  return {
    id: input.id,
    organizationId: "org-1",
    email: input.email,
    loginName: input.loginName,
    firstName: input.firstName,
    lastName: input.lastName,
    roles: input.roles,
    userType: input.userType,
    status: "demo",
    teamId: "team-east-property",
    teamName: "East Property Team",
    managerUserId: input.managerUserId,
    employeeCode: input.employeeCode,
    externalSubject: input.externalSubject,
    identityProvider: "mock",
    authMode: "hybrid",
  };
}

export function buildSessionUser(user: UserRecord) {
  const permissions = [...new Set(user.roles.flatMap((role) => ROLE_PERMISSIONS[role]))];
  return {
    id: user.id,
    organizationId: user.organizationId,
    email: user.email,
    loginName: user.loginName,
    firstName: user.firstName,
    lastName: user.lastName,
    displayName: `${user.firstName} ${user.lastName}`,
    roles: user.roles,
    permissions,
    userType: user.userType,
    status: user.status,
    teamId: user.teamId,
    teamName: user.teamName,
    managerUserId: user.managerUserId,
    employeeCode: user.employeeCode,
    externalSubject: user.externalSubject,
    identityProvider: user.identityProvider,
    authMode: user.authMode,
  };
}
