import type {
  AccessPortalPayload,
  CommercialDeveloperOverview,
  CommercialMetricPoint,
  CommercialPaymentRecord,
  CommercialSandboxState,
  AccessRequestInput,
  AccessRequestRecord,
  CannedPhrase,
  ClaimRecord,
  ClaimStatus,
  ClaimStep,
  ClaimStepItem,
  ClaimStepItemKey,
  ClaimStepKey,
  DashboardAnalyticsConfig,
  DashboardComparisonPoint,
  DashboardReminderNote,
  DashboardSentimentPoint,
  DashboardToolId,
  IntakeClaimInput,
  LicensePlan,
  ManagerHint,
  ManagerSuggestion,
  ManagerMetricDefinition,
  ManagerThresholds,
  NoteTemplate,
  RegisteredWorkspaceUser,
  UploadReviewRecord,
  UserDashboardLayout,
  TenantLicenseSummary,
} from "../../../shared/src";
import { buildSandboxClaims, mockCannedPhrases, mockClaims, mockNoteTemplate, mockThresholds } from "../data/mockData";
import { buildSandboxUploadRecords, type SandboxScenarioOptions } from "../lib/analytics";
import {
  getRegisteredWorkspaceUsers,
  getWorkspaceProfileByUserId,
  getWorkspaceProfiles,
  getWorkspaceSession,
  setRegisteredWorkspaceUserAccess,
  setWorkspaceTenantAccessStatus,
} from "./session";
import { clearAllClaimPhotoEntries, seedSandboxClaimPhotos } from "./claimPhotos";

export interface DashboardPayload {
  claims: ClaimRecord[];
  thresholds: ManagerThresholds;
  uploadRecords: UploadReviewRecord[];
  analyticsConfig: DashboardAnalyticsConfig;
  reminderNotes: DashboardReminderNote[];
  comparisonSeries: DashboardComparisonPoint[];
  sentimentSeries: DashboardSentimentPoint[];
  userDashboardLayout: UserDashboardLayout;
}

export const SANDBOX_DATA_RESET_EVENT = "claims-os-data-reset";

const SANDBOX_STORAGE_KEY = "claims-os-sandbox-active";
const SANDBOX_PROFILE_STORAGE_KEY = "claims-os-sandbox-profile";
const SANDBOX_RUN_STORAGE_KEY = "claims-os-sandbox-run";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";
type SandboxPerformanceProfile = "winning" | "missing";
const ADJUSTER_USER_IDS = ["user-adjuster-demo", "user-adjuster-taylor", "user-adjuster-emma"] as const;

function isBrowser() {
  return typeof window !== "undefined";
}

function shouldUseBackendReads() {
  return isBrowser() && !readSandboxPreference();
}

async function requestBackend<T>(path: string, init?: RequestInit) {
  const session = getWorkspaceSession();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-User-Id": session.userId,
      "X-Org-Id": session.organizationId,
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    throw new Error(`Backend request failed (${response.status})`);
  }

  const payload = await response.json() as { success: boolean; data: T };
  return payload.data;
}

function readSandboxPreference() {
  return isBrowser() && window.localStorage.getItem(SANDBOX_STORAGE_KEY) === "true";
}

function writeSandboxPreference(active: boolean) {
  if (!isBrowser()) return;
  window.localStorage.setItem(SANDBOX_STORAGE_KEY, active ? "true" : "false");
}

function readSandboxPerformanceProfile(): SandboxPerformanceProfile {
  if (!isBrowser()) return "winning";
  const stored = window.localStorage.getItem(SANDBOX_PROFILE_STORAGE_KEY);
  return stored === "missing" ? "missing" : "winning";
}

function writeSandboxPerformanceProfile(profile: SandboxPerformanceProfile) {
  if (!isBrowser()) return;
  window.localStorage.setItem(SANDBOX_PROFILE_STORAGE_KEY, profile);
}

function readSandboxRunId() {
  if (!isBrowser()) return "RUN-0000";
  return window.localStorage.getItem(SANDBOX_RUN_STORAGE_KEY) || "RUN-0000";
}

function writeSandboxRunId(runId: string) {
  if (!isBrowser()) return;
  window.localStorage.setItem(SANDBOX_RUN_STORAGE_KEY, runId);
}

function createSandboxRunId() {
  return `RUN-${Math.floor(1000 + Math.random() * 9000)}`;
}

function broadcastDataReset() {
  if (!isBrowser()) return;
  window.dispatchEvent(new CustomEvent(SANDBOX_DATA_RESET_EVENT));
}

function buildBaselineClaims() {
  return structuredClone(mockClaims) as ClaimRecord[];
}

function buildSandboxClaimSeed() {
  return structuredClone(buildSandboxClaims()) as ClaimRecord[];
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function randomPercentOffset() {
  return (Math.floor(Math.random() * 3) + 1) / 100;
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

interface SandboxScenario {
  profile: SandboxPerformanceProfile;
  monthlyOutcomePattern: boolean[];
  intensity: number;
  volatility: number;
  healthBias: number;
}

function jitterMetric(value: number, direction: 1 | -1, digits = 0) {
  const adjusted = value * (1 + randomPercentOffset() * direction);
  return Number(adjusted.toFixed(digits));
}

function chooseWinningMonth(index: number, profile: SandboxPerformanceProfile) {
  const roll = Math.random();
  if (profile === "winning") {
    if (index % 5 === 2) return false;
    return roll > 0.18;
  }
  if (index % 4 === 1) return true;
  return roll > 0.72;
}

function buildSandboxScenario(profile: SandboxPerformanceProfile): SandboxScenario {
  const volatility = Number((1 + Math.random() * 1.4).toFixed(2));
  const intensity = Number((1.1 + Math.random() * 1.8).toFixed(2));
  const healthBias = profile === "winning"
    ? Number((0.55 + Math.random() * 0.28).toFixed(2))
    : Number((0.18 + Math.random() * 0.22).toFixed(2));

  const monthlyOutcomePattern = baseMonthLabels.map((_, index) => {
    const baseWin = chooseWinningMonth(index, profile);
    const volatilityFlip = Math.random() < (profile === "winning" ? 0.12 * volatility : 0.18 * volatility);
    return volatilityFlip ? !baseWin : baseWin;
  });

  return {
    profile,
    monthlyOutcomePattern,
    intensity,
    volatility,
    healthBias,
  };
}

let claimsStore = readSandboxPreference() ? buildSandboxClaimSeed() : buildBaselineClaims();
let thresholdsStore = structuredClone(mockThresholds) as ManagerThresholds;
let noteTemplateStore = structuredClone(mockNoteTemplate) as NoteTemplate;
let cannedPhrasesStore = structuredClone(mockCannedPhrases) as CannedPhrase[];
let checklistBlueprintStore = structuredClone(mockClaims[0]?.steps ?? []) as ClaimStep[];
let claimPhraseOverridesStore: Record<string, Record<string, string>> = {};
let claimNoteTemplateOverridesStore: Record<string, NoteTemplate> = {};
let uploadRecordsStore = structuredClone(buildSandboxUploadRecords()) as UploadReviewRecord[];
let analyticsConfigStore: DashboardAnalyticsConfig = {
  widgets: [
    { id: "quality-nps-trend", title: "Quality Trend", chartType: "line", enabled: true },
    { id: "quality-driver-mix", title: "Team Reminders", chartType: "bar", enabled: true },
    { id: "customer-voice-mix", title: "Customer Voice Mix", chartType: "pie", enabled: true },
  ],
};
let dashboardReminderNotesStore: DashboardReminderNote[] = [
  {
    id: "note-weekly-1",
    cadence: "weekly",
    title: "Weekly focus",
    body: "Confirm next action quality before closing each file. Strong expectation setting and timely documentation are still the biggest quality protectors.",
    audience: "team",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "note-monthly-1",
    cadence: "monthly",
    title: "Monthly reminder",
    body: "Use the manager hints above each checklist step and keep customer-facing explanations simple, specific, and documented in the file note.",
    audience: "team",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "note-adjuster-taylor",
    cadence: "weekly",
    title: "Taylor follow-up",
    body: "Keep water-loss expectation setting especially tight this week and confirm the next contact date before leaving each file.",
    audience: "adjuster",
    targetUserId: "user-adjuster-taylor",
    targetDisplayName: "Taylor Bennett (A)",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "note-adjuster-emma",
    cadence: "weekly",
    title: "Emma inspection focus",
    body: "Document inspection scope clearly and capture any supplement exposure in the step notes before moving into estimate work.",
    audience: "adjuster",
    targetUserId: "user-adjuster-emma",
    targetDisplayName: "Emma Lawson (A)",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "note-adjuster-demo",
    cadence: "weekly",
    title: "Alex priority",
    body: "You are handling a broader mix right now, so use pinned notes early and keep the action plan current on every red or yellow file.",
    audience: "adjuster",
    targetUserId: "user-adjuster-demo",
    targetDisplayName: "Alan Adjuster (A)",
    updatedAt: new Date().toISOString(),
  },
];
const licensePlansStore: LicensePlan[] = [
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
    description: "Adds stronger multi-team oversight, richer analytics, and tenant-level commercial onboarding readiness.",
    highlights: ["Team dashboards", "Quality and NPS uploads", "Tenant controls", "Provisioning workflow"],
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
let tenantLicenseSummaryStore: TenantLicenseSummary = {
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
let accessRequestsStore: AccessRequestRecord[] = [
  {
    id: "access-request-1001",
    organizationId: "org-1",
    companyName: "AllIn Demo Carrier",
    contactName: "Morgan Manager",
    contactEmail: "morgan.manager@allin.demo",
    requestedPlanId: "plan-operations-pro",
    desiredSeatCount: 12,
    notes: "Demo tenant seeded for SaaS licensing walkthroughs.",
    status: "active",
    createdAt: "2026-03-15T13:00:00.000Z",
    paidAt: "2026-03-16T09:30:00.000Z",
    provisionedAt: "2026-03-17T11:00:00.000Z",
  },
];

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
  return {
    totalRevenue18Months,
    averageMonthlyRevenue: timeline.length ? Number((totalRevenue18Months / timeline.length).toFixed(0)) : 0,
    currentMonthlyRevenue: timeline[timeline.length - 1]?.revenue ?? 0,
    paidAccounts: timeline[timeline.length - 1]?.paidAccounts ?? 0,
    activeSubscriptions: timeline[timeline.length - 1]?.paidAccounts ?? 0,
    grantedUsers: timeline[timeline.length - 1]?.grantedUsers ?? 0,
    monthlyActiveUsers: timeline[timeline.length - 1]?.monthlyActiveUsers ?? 0,
    averageEngagementRate: timeline.length
      ? Number((timeline.reduce((sum, point) => sum + point.engagementRate, 0) / timeline.length).toFixed(1))
      : 0,
    lastPaymentAt: paymentRecords[0]?.processedAt,
  };
}

function buildSandboxCommercialModel(seed = 4) {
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

  const developerTimeline: CommercialMetricPoint[] = monthWindow.map((month, index) => {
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
    };
  });

  const paymentRecords: CommercialPaymentRecord[] = monthWindow.flatMap((month, monthIndex) => {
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
    developerTimeline,
    developerOverview: summarizeCommercialTimeline(developerTimeline, paymentRecords),
    sandboxState: {
      mode: "sandbox",
      active: true,
      windowMonths: 18,
      lastGeneratedAt: new Date().toISOString(),
    } satisfies CommercialSandboxState,
  };
}

let paymentRecordsStore: CommercialPaymentRecord[] = [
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

let developerTimelineStore: CommercialMetricPoint[] = buildCommercialMonthWindow().map((month, index) => {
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

let developerOverviewStore: CommercialDeveloperOverview = summarizeCommercialTimeline(developerTimelineStore, paymentRecordsStore);
let commercialSandboxStateStore: CommercialSandboxState = {
  mode: "seeded",
  active: false,
  windowMonths: 18,
};

function cloneRegisteredUsers(): RegisteredWorkspaceUser[] {
  return structuredClone(getRegisteredWorkspaceUsers());
}

function syncLicenseSummaryCounts() {
  const registeredUsers = getRegisteredWorkspaceUsers();
  tenantLicenseSummaryStore = {
    ...tenantLicenseSummaryStore,
    activeUserCount: registeredUsers.filter((user) => user.accessGranted).length,
    pendingInvites: registeredUsers.filter((user) => !user.accessGranted).length,
  };
  developerOverviewStore = {
    ...developerOverviewStore,
    grantedUsers: tenantLicenseSummaryStore.activeUserCount,
    monthlyActiveUsers: Math.max(developerOverviewStore.monthlyActiveUsers, Math.round(tenantLicenseSummaryStore.activeUserCount * 0.75)),
  };
}
const defaultDashboardTools: UserDashboardLayout["tools"] = [
  { id: "personal-calendar", title: "My Calendar", visible: true, size: "full", collapsed: false },
  { id: "team-reminders", title: "Team Reminders", visible: true, size: "full", collapsed: false },
  { id: "user-vs-team", title: "User Vs Team", visible: true, size: "full", collapsed: false },
  { id: "starred-claims", title: "Starred Claims", visible: true, size: "full", collapsed: false },
  { id: "customer-voice", title: "Action Focus", visible: true, size: "half", collapsed: false },
  { id: "needs-review", title: "Needs Review", visible: true, size: "full", collapsed: false },
  { id: "promoter-trend", title: "Customer Satisfaction Trend", visible: true, size: "half", collapsed: false },
  { id: "adjuster-notes", title: "Manager Notes", visible: true, size: "half", collapsed: false },
  { id: "language-signals", title: "Language Signals", visible: true, size: "full", collapsed: true },
];
let userDashboardLayoutsStore: Record<string, UserDashboardLayout> = {
  "user-adjuster-demo": {
    userId: "user-adjuster-demo",
    tools: structuredClone(defaultDashboardTools),
    updatedAt: new Date().toISOString(),
  },
  "user-adjuster-taylor": {
    userId: "user-adjuster-taylor",
    tools: structuredClone(defaultDashboardTools),
    updatedAt: new Date().toISOString(),
  },
  "user-adjuster-emma": {
    userId: "user-adjuster-emma",
    tools: structuredClone(defaultDashboardTools),
    updatedAt: new Date().toISOString(),
  },
  "user-manager-demo": {
    userId: "user-manager-demo",
    tools: structuredClone(defaultDashboardTools),
    updatedAt: new Date().toISOString(),
  },
};
const baseMonthLabels = ["Oct 24", "Nov 24", "Dec 24", "Jan 25", "Feb 25", "Mar 25", "Apr 25", "May 25", "Jun 25", "Jul 25", "Aug 25", "Sep 25", "Oct 25", "Nov 25", "Dec 25", "Jan 26", "Feb 26", "Mar 26"];
const baseDashboardComparisonSeries: DashboardComparisonPoint[] = baseMonthLabels.map((label, index) => ({
  label,
  userTimeToPay: Math.max(7, Number((16 - index * 0.45 + Math.sin(index / 1.8) * 1.4).toFixed(1))),
  teamTimeToPay: Math.max(9, Number((18 - index * 0.38 + Math.cos(index / 2.1) * 1.6).toFixed(1))),
  userQuality: Math.min(96, Math.max(68, Math.round(68 + index * 1.45 + Math.sin(index / 2) * 3))),
  teamQuality: Math.min(92, Math.max(64, Math.round(65 + index * 1.2 + Math.cos(index / 2.3) * 2.5))),
}));
const initialSandboxScenario = readSandboxPreference()
  ? buildSandboxScenario(readSandboxPerformanceProfile())
  : null;
let dashboardComparisonSeriesStore: DashboardComparisonPoint[] = readSandboxPreference()
  ? buildSandboxComparisonSeries(initialSandboxScenario as SandboxScenario)
  : structuredClone(baseDashboardComparisonSeries);
const baseDashboardSentimentSeries: DashboardSentimentPoint[] = baseMonthLabels.map((label, index) => ({
  label,
  promoters: Math.max(4, Math.round(6 + index * 0.35 + Math.sin(index / 2) * 2)),
  detractors: Math.max(1, Math.round(4 + Math.cos(index / 2.1) * 1.5)),
}));
let dashboardSentimentSeriesStore: DashboardSentimentPoint[] = readSandboxPreference()
  ? buildSandboxSentimentSeries(initialSandboxScenario as SandboxScenario)
  : structuredClone(baseDashboardSentimentSeries);
let managerMetricDefinitionsStore: ManagerMetricDefinition[] = [
  {
    id: "metric-contact-sla",
    label: "Initial Contact SLA",
    category: "sla",
    description: "Tracks how quickly the handler makes first contact after assignment.",
    target: 1,
    green: 1,
    yellow: 2,
    source: "system",
    enabled: true,
  },
  {
    id: "metric-inspection-sla",
    label: "Inspection Timing",
    category: "sla",
    description: "Measures how quickly inspections are scheduled or completed.",
    target: 3,
    green: 2,
    yellow: 4,
    source: "system",
    enabled: true,
  },
  {
    id: "metric-payment-cycle",
    label: "Payment Cycle",
    category: "financial",
    description: "Monitors elapsed time from assignment to payment issuance.",
    target: 7,
    green: 5,
    yellow: 10,
    source: "system",
    enabled: true,
  },
  {
    id: "metric-quality-score",
    label: "Quality Score",
    category: "quality",
    description: "Uses uploaded review data to track claim handling quality trends.",
    target: 85,
    green: 90,
    yellow: 75,
    source: "system",
    enabled: true,
  },
];

const managerHintsStore: ManagerHint[] = [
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
];

const managerSuggestionsStore: ManagerSuggestion[] = [
  {
    id: "suggestion-water-contact-initial-contact",
    organizationId: "org-1",
    lossType: "water",
    stepKey: "contact",
    checklistItemKey: "initial-contact-completed",
    body: "For water claims, confirm mitigation status and document the customer expectation you set during first contact.",
    updatedAt: "2026-03-19T12:12:00.000Z",
  },
  {
    id: "suggestion-wind-inspection-damage-scope",
    organizationId: "org-1",
    lossType: "wind",
    stepKey: "inspection",
    checklistItemKey: "inspection-scheduled",
    body: "For wind claims, note which elevations were reviewed and whether temporary repairs were already completed.",
    updatedAt: "2026-03-19T12:15:00.000Z",
  },
];

function normalizeBlueprint(steps: ClaimStep[]) {
  return steps.map((step) => ({
    ...step,
    notes: step.notes ?? "",
    items: step.items.map((item) => ({
      ...item,
      checked: false,
      checkedAt: undefined,
    })),
  }));
}

checklistBlueprintStore = normalizeBlueprint(checklistBlueprintStore);

function resetClaimDerivedState() {
  claimPhraseOverridesStore = {};
  claimNoteTemplateOverridesStore = {};
}

function buildSandboxComparisonSeries(scenario: SandboxScenario) {
  const { profile, monthlyOutcomePattern, intensity, volatility } = scenario;
  const performanceSwing = profile === "winning" ? randomInt(3, 6) + Math.round(intensity) : randomInt(4, 7) + Math.round(intensity);
  const timeSwing = profile === "winning" ? randomInt(2, 5) + Math.round(volatility) : randomInt(3, 6) + Math.round(volatility);
  return baseDashboardComparisonSeries.map((entry, index) => {
    const userWinsThisMonth = monthlyOutcomePattern[index] ?? chooseWinningMonth(index, profile);
    const timeBias: 1 | -1 = userWinsThisMonth ? -1 : 1;
    const qualityBias: 1 | -1 = userWinsThisMonth ? 1 : -1;
    const teamTimeBias: 1 | -1 = timeBias === -1 ? 1 : -1;
    const teamQualityBias: 1 | -1 = qualityBias === 1 ? -1 : 1;
    const timeDigits = 1;

    return {
      label: entry.label,
      userTimeToPay: clampNumber(jitterMetric(entry.userTimeToPay + (userWinsThisMonth ? -timeSwing : timeSwing + intensity), timeBias, timeDigits), 4.5, 28),
      teamTimeToPay: clampNumber(jitterMetric(entry.teamTimeToPay + (userWinsThisMonth ? performanceSwing - 1 : -(performanceSwing - 2)), teamTimeBias, timeDigits), 6, 27),
      userQuality: clampNumber(jitterMetric(entry.userQuality + (userWinsThisMonth ? performanceSwing : -performanceSwing - Math.round(volatility)), qualityBias), 42, 99),
      teamQuality: clampNumber(jitterMetric(entry.teamQuality + (userWinsThisMonth ? -(performanceSwing - 1) : performanceSwing - 1), teamQualityBias), 48, 98),
    };
  });
}

function buildSandboxSentimentSeries(scenario: SandboxScenario) {
  const { profile, monthlyOutcomePattern, intensity, volatility } = scenario;
  const swing = profile === "winning" ? randomInt(3, 6) + Math.round(intensity) : randomInt(4, 7) + Math.round(intensity);
  return baseDashboardSentimentSeries.map((entry, index) => {
    const userWinsThisMonth = monthlyOutcomePattern[index] ?? chooseWinningMonth(index, profile);
    const promoters = userWinsThisMonth
      ? entry.promoters + swing + Math.floor(Math.random() * (3 + volatility))
      : entry.promoters - Math.max(2, swing - 1) - Math.floor(Math.random() * (2 + volatility));
    const detractors = userWinsThisMonth
      ? entry.detractors - Math.max(1, swing - 3) + Math.floor(Math.random() * (2 + volatility / 2))
      : entry.detractors + swing + Math.floor(Math.random() * (3 + volatility));

    return {
      ...entry,
      promoters: clampNumber(promoters, 1, 22),
      detractors: clampNumber(detractors, 1, 14),
    };
  });
}

function resetSandboxAwareStores(sandboxActive: boolean) {
  const profile = readSandboxPerformanceProfile();
  const scenario = buildSandboxScenario(profile);
  claimsStore = sandboxActive ? randomizeSandboxClaimSeed(scenario) : buildBaselineClaims();
  claimsStore = claimsStore.map((claim) => hydrateClaimAssignment(claim));
  const uploadOptions: SandboxScenarioOptions = {
    profile,
    monthlyOutcomePattern: scenario.monthlyOutcomePattern,
    intensity: scenario.intensity,
    volatility: scenario.volatility,
  };
  uploadRecordsStore = structuredClone(buildSandboxUploadRecords(uploadOptions));
  dashboardComparisonSeriesStore = sandboxActive
    ? buildSandboxComparisonSeries(scenario)
    : structuredClone(baseDashboardComparisonSeries);
  dashboardSentimentSeriesStore = sandboxActive
    ? buildSandboxSentimentSeries(scenario)
    : structuredClone(baseDashboardSentimentSeries);
  resetClaimDerivedState();
  if (sandboxActive) {
    seedSandboxClaimPhotos(claimsStore);
  } else {
    clearAllClaimPhotoEntries();
  }
}

function randomizeSandboxClaimSeed(scenario: SandboxScenario) {
  const { profile, healthBias, intensity, volatility } = scenario;
  return buildSandboxClaimSeed().map((claim, index) => {
    const randomized = structuredClone(claim);
    const totalItems = randomized.steps.reduce((sum, step) => sum + step.items.length, 0);
    const completionTarget = clampNumber(
      Math.round(totalItems * (healthBias + (Math.random() - 0.5) * 0.32)),
      1,
      totalItems,
    );
    let remaining = completionTarget;
    randomized.steps = randomized.steps.map((step) => ({
      ...step,
      items: step.items.map((item) => {
        const checked = remaining > 0 && Math.random() > (profile === "winning" ? 0.18 : 0.42);
        if (checked) remaining -= 1;
        return {
          ...item,
          checked,
          checkedAt: checked ? new Date().toISOString() : undefined,
        };
      }),
    }));
    const statusRoll = Math.random();
    randomized.status = statusRoll > (profile === "winning" ? 0.8 : 0.94)
      ? "closed"
      : statusRoll > (profile === "winning" ? 0.58 : 0.4)
        ? "open"
        : "pending";
    randomized.starred = Math.random() > (profile === "winning" ? 0.7 : 0.55);
    randomized.underReview = Math.random() > (profile === "winning" ? 0.88 : 0.56);
    randomized.actionItems = randomized.actionItems.map((item) => ({
      ...item,
      completed: Math.random() > (profile === "winning" ? 0.35 : 0.72),
      completedAt: Math.random() > (profile === "winning" ? 0.35 : 0.72) ? new Date().toISOString() : undefined,
    }));
    randomized.contactDate = Math.random() > (profile === "winning" ? 0.08 : 0.36) ? randomized.contactDate || randomized.assignmentDate : "";
    randomized.inspectionDate = Math.random() > (profile === "winning" ? 0.18 : 0.48) ? randomized.inspectionDate || randomized.notificationDate : "";
    randomized.paymentDate = randomized.status === "closed" || Math.random() > (profile === "winning" ? 0.45 : 0.74)
      ? randomized.paymentDate || randomized.inspectionDate || randomized.contactDate
      : "";
    if (profile === "missing" && Math.random() > 0.55) {
      randomized.contactDate = "";
    }
    if (profile === "missing" && Math.random() > 0.6) {
      randomized.inspectionDate = "";
    }
    if (profile === "winning" && !randomized.contactDate) {
      randomized.contactDate = randomized.assignmentDate || randomized.notificationDate;
    }
    randomized.deletedAt = claim.deletedAt && Math.random() > 0.5 ? claim.deletedAt : undefined;
    if (randomized.deletedAt) randomized.status = "open";
    randomized.nextAction = profile === "winning"
      ? randomized.nextAction
      : `Re-anchor file plan and close the biggest open gap (${Math.max(1, Math.round(intensity + volatility))} follow-ups outstanding).`;
    randomized.concerns = profile === "winning"
      ? randomized.concerns
      : `${randomized.concerns} File is showing delayed movement and may need clearer expectation setting.`;
    const assignedUserId = ADJUSTER_USER_IDS[index % ADJUSTER_USER_IDS.length];
    const assignedProfile = getWorkspaceProfileByUserId(assignedUserId);
    randomized.assignedUserId = assignedUserId;
    randomized.assignedDisplayName = assignedProfile?.displayName ?? randomized.assignedDisplayName ?? "Assigned adjuster";
    return randomized;
  });
}

function buildStarterSteps(): ClaimRecord["steps"] {
  return structuredClone(normalizeBlueprint(checklistBlueprintStore));
}

function buildItemKey(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `item-${Date.now()}`;
}

function findPhrase(itemKey: ClaimStepItemKey, lossType: CannedPhrase["lossType"] = "all") {
  return (
    cannedPhrasesStore.find(
      (phrase) => phrase.checklistItemKey === itemKey && phrase.lossType === lossType,
    )?.canned
    ?? cannedPhrasesStore.find(
      (phrase) => phrase.checklistItemKey === itemKey && phrase.lossType === "all",
    )?.canned
  );
}

function findClaimPhrase(
  claimId: string,
  itemKey: ClaimStepItemKey,
  lossType: CannedPhrase["lossType"] = "all",
) {
  return claimPhraseOverridesStore[claimId]?.[itemKey] ?? findPhrase(itemKey, lossType);
}

function activeClaims() {
  return claimsStore.filter((claim) => claim.status !== "closed" && !claim.deletedAt);
}

function storedClaims() {
  return claimsStore.filter((claim) => claim.status === "closed" && !claim.deletedAt);
}

function deletedClaims() {
  return claimsStore.filter((claim) => Boolean(claim.deletedAt));
}

function getWorkspaceAccess(userId = getWorkspaceSession().userId) {
  const session = getWorkspaceProfileByUserId(userId) ?? getWorkspaceSession();
  return {
    userId: session.userId,
    role: session.role,
    displayName: session.displayName,
  };
}

function cloneLicensePlans() {
  return structuredClone(licensePlansStore);
}

function cloneLicenseSummary() {
  return structuredClone(tenantLicenseSummaryStore);
}

function cloneAccessRequests() {
  return structuredClone(accessRequestsStore);
}

function getDefaultAssignedUserId(claimId: string) {
  const seed = claimId.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return ADJUSTER_USER_IDS[seed % ADJUSTER_USER_IDS.length];
}

function hydrateClaimAssignment(claim: ClaimRecord) {
  if (claim.assignedUserId && claim.assignedDisplayName) return claim;
  const assignedUserId = claim.assignedUserId ?? getDefaultAssignedUserId(claim.id);
  const profile = getWorkspaceProfileByUserId(assignedUserId);
  claim.assignedUserId = assignedUserId;
  claim.assignedDisplayName = profile?.displayName ?? claim.assignedDisplayName ?? "Assigned adjuster";
  return claim;
}

function scopedClaims(source: ClaimRecord[], userId = getWorkspaceSession().userId) {
  const access = getWorkspaceAccess(userId);
  return source
    .map((claim) => hydrateClaimAssignment(claim))
    .filter((claim) => access.role === "manager" || claim.assignedUserId === access.userId);
}

function buildGeneratedNote(claim: ClaimRecord) {
  const noteTemplate = claimNoteTemplateOverridesStore[claim.id] ?? noteTemplateStore;
  const notesSection = claim.pinnedNotes.map((note) => note.body).join(" ");
  const planSection = claim.actionItems
    .map((item) => `${item.completed ? "Completed" : "Open"} action: ${item.text}${item.dueDate ? ` due ${item.dueDate}` : ""}.`)
    .join(" ");
  const stepParagraphs = claim.steps
    .map((step) => {
      const completedItems = step.items
        .filter((item) => item.checked)
        .map((item) => sentenceCase(findClaimPhrase(claim.id, item.key, claim.lossType) ?? item.label));
      const stepNotes = step.notes.trim() ? sentenceCase(step.notes.trim()) : "";
      const stepContent = [...completedItems, stepNotes].filter(Boolean).join(" ");
      return stepContent ? `${step.label}: ${stepContent}` : "";
    })
    .filter(Boolean);

  const paragraphs = [
    [noteTemplate.intro, noteTemplate.transition].filter(Boolean).join(" ").trim(),
    stepParagraphs.length ? stepParagraphs.join("\n\n") : "Claim workflow: Initial handling plan created from intake.",
    notesSection ? `Pinned notes: ${sentenceCase(notesSection)}` : "",
    planSection ? `Action plan: ${sentenceCase(planSection)}` : "",
    sentenceCase(`Insured concern focus: ${claim.concerns}`),
    sentenceCase(`Next action: ${claim.nextAction}`),
    noteTemplate.closing,
  ].filter(Boolean);

  return paragraphs.join("\n\n").replace(/[ \t]+/g, " ").trim();
}

function getClaim(claimId: string) {
  return claimsStore.find((item) => item.id === claimId) ?? null;
}

function cloneClaim(claim: ClaimRecord | null) {
  return claim ? structuredClone(claim) : null;
}

function cloneClaims(claims: ClaimRecord[]) {
  return structuredClone(claims);
}

function cloneBlueprint() {
  return structuredClone(checklistBlueprintStore);
}

function clonePhrases() {
  return structuredClone(cannedPhrasesStore);
}

function cloneTemplate() {
  return structuredClone(noteTemplateStore);
}

function cloneThresholds() {
  return structuredClone(thresholdsStore);
}

function cloneHints() {
  return structuredClone(managerHintsStore);
}

function cloneSuggestions() {
  return structuredClone(managerSuggestionsStore);
}

function cloneUploadRecords() {
  return structuredClone(uploadRecordsStore);
}

function cloneAnalyticsConfig() {
  return structuredClone(analyticsConfigStore);
}

function cloneReminderNotes() {
  return structuredClone(dashboardReminderNotesStore);
}

function cloneComparisonSeries() {
  return structuredClone(dashboardComparisonSeriesStore);
}

function normalizeIdentityValue(value: string) {
  return value.trim().toLowerCase();
}

function monthLabelToSortableValue(label: string) {
  const parts = label.trim().split(/\s+/);
  if (parts.length !== 2) return Number.MAX_SAFE_INTEGER;
  const [monthText, yearText] = parts;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthIndex = months.findIndex((month) => month.toLowerCase() === monthText.slice(0, 3).toLowerCase());
  const year = Number(yearText);
  if (monthIndex === -1 || Number.isNaN(year)) return Number.MAX_SAFE_INTEGER;
  const fullYear = year < 100 ? 2000 + year : year;
  return fullYear * 100 + monthIndex;
}

function resolveComparisonIdentity(userId: string) {
  const session = getWorkspaceSession();
  if (session.userId === userId) {
    return {
      displayName: session.displayName,
      loginName: session.loginName,
      email: session.email,
      authMode: session.authMode,
      identityProvider: session.identityProvider,
    };
  }

  if (userId === "user-manager-demo") {
    return {
      displayName: "Morgan Manager",
      loginName: "morgan.manager",
      email: "morgan.manager@allin.demo",
      authMode: "sso-ready" as const,
      identityProvider: "mock" as const,
    };
  }

  return {
      displayName: "Alan Adjuster",
      loginName: "alan.adjuster",
      email: "alan.adjuster@allin.demo",
    authMode: "sso-ready" as const,
    identityProvider: "mock" as const,
  };
}

function buildComparisonSeriesFromUploads(userId: string) {
  const identity = resolveComparisonIdentity(userId);
  const loginName = normalizeIdentityValue(identity.loginName);
  const email = normalizeIdentityValue(identity.email);
  const displayName = normalizeIdentityValue(identity.displayName);
  const grouped = new Map<string, UploadReviewRecord[]>();

  uploadRecordsStore.forEach((record) => {
    const bucket = grouped.get(record.monthLabel) ?? [];
    bucket.push(record);
    grouped.set(record.monthLabel, bucket);
  });

  const derivedSeries = [...grouped.entries()].map(([label, records]) => {
    const matchedUserRecords = records.filter((record) => {
      const recordLogin = normalizeIdentityValue(record.reviewerLogin);
      const recordEmail = normalizeIdentityValue(record.reviewerEmail);
      const recordName = normalizeIdentityValue(record.reviewerName);
      return Boolean(recordLogin && recordLogin === loginName)
        || Boolean(recordEmail && recordEmail === email)
        || Boolean(recordName && recordName === displayName);
    });

    const userRecords = matchedUserRecords.length ? matchedUserRecords : records.slice(0, 1);
    const average = (values: number[]) => (values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)) : 0);

    return {
      label,
      userTimeToPay: average(userRecords.map((record) => record.timeToPayDays).filter((value) => value > 0)),
      teamTimeToPay: average(records.map((record) => record.timeToPayDays).filter((value) => value > 0)),
      userQuality: Math.round(average(userRecords.map((record) => record.qualityScore).filter((value) => value > 0))),
      teamQuality: Math.round(average(records.map((record) => record.qualityScore).filter((value) => value > 0))),
    };
  });

  const sortedSeries = derivedSeries.sort((left, right) => monthLabelToSortableValue(left.label) - monthLabelToSortableValue(right.label));

  if (!sortedSeries.length || sortedSeries.every((entry) => !entry.userTimeToPay && !entry.teamTimeToPay && !entry.userQuality && !entry.teamQuality)) {
    return cloneComparisonSeries();
  }

  return sortedSeries;
}

function cloneSentimentSeries() {
  return structuredClone(dashboardSentimentSeriesStore);
}

function ensureUserDashboardLayout(userId: string) {
  if (!userDashboardLayoutsStore[userId]) {
    userDashboardLayoutsStore[userId] = {
      userId,
      tools: structuredClone(defaultDashboardTools),
      updatedAt: new Date().toISOString(),
    };
  }

  const current = userDashboardLayoutsStore[userId];
  const normalizedTools = current.tools.map((tool) => (
    String(tool.id) === "operational-snapshot"
      ? { ...tool, id: "personal-calendar", title: "My Calendar" }
      : String(tool.id) === "manager-photos"
        ? null
      : tool
  )).filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
  const byId = new Map(normalizedTools.map((tool) => [tool.id, tool]));
  const mergedTools = defaultDashboardTools.map((tool) => {
    const existing = byId.get(tool.id);
    return existing
      ? {
          ...tool,
          visible: existing.visible,
          collapsed: existing.collapsed,
        }
      : { ...tool };
  });

  userDashboardLayoutsStore[userId] = {
    ...current,
    tools: mergedTools,
  };

  return userDashboardLayoutsStore[userId];
}

function cloneUserDashboardLayout(userId: string) {
  return structuredClone(ensureUserDashboardLayout(userId));
}

function cloneManagerMetrics() {
  return structuredClone(managerMetricDefinitionsStore);
}

function logHistory(claim: ClaimRecord, eventType: string, message: string) {
  const now = new Date().toISOString();
  claim.updatedAt = now;
  claim.history.unshift({
    id: `history-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    eventType,
    message,
    createdAt: now,
  });
}

function sentenceCase(text: string) {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  const normalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return /[.!?]$/.test(normalized) ? normalized : `${normalized}.`;
}

function makeBlankClaim(): IntakeClaimInput {
  return {
    insuredName: "",
    claimNumber: `DRAFT-${Date.now()}`,
    policyNumber: "",
    policyInceptionDate: "",
    lossType: "water",
    policyType: "",
    status: "open",
    lossDate: "",
    notificationDate: "",
    assignmentDate: "",
    contactDate: "",
    inspectionDate: "",
    paymentDate: "",
    phone: "",
    email: "",
    address: "",
    limits: { covA: "", covB: "", covC: "", covD: "" },
    description: "",
    concerns: "",
    nextAction: "",
    starred: false,
    underReview: false,
  };
}

export async function polishFileNote(input: string): Promise<string> {
  const lines = input.split(/\n+/).map((line) => sentenceCase(line)).filter(Boolean);
  const polished = lines.join("\n\n");
  return `Make this better for my file note.\n\n${polished}`.replace(/[ \t]+/g, " ").trim();
}

export async function getDashboardPayload(userId = "user-adjuster-demo"): Promise<DashboardPayload> {
  if (shouldUseBackendReads()) {
    try {
      const payload = await requestBackend<Partial<DashboardPayload> & {
        claims: ClaimRecord[];
        thresholds: ManagerThresholds;
        uploadRecords: UploadReviewRecord[];
        analyticsConfig: DashboardAnalyticsConfig;
        sentimentSeries: DashboardSentimentPoint[];
        userDashboardLayout: UserDashboardLayout;
      }>("/api/dashboard");

      return {
        claims: structuredClone(payload.claims),
        thresholds: structuredClone(payload.thresholds),
        uploadRecords: structuredClone(payload.uploadRecords),
        analyticsConfig: structuredClone(payload.analyticsConfig),
        reminderNotes: cloneReminderNotes(),
        comparisonSeries: structuredClone(buildComparisonSeriesFromUploads(userId)),
        sentimentSeries: structuredClone(payload.sentimentSeries),
        userDashboardLayout: structuredClone(payload.userDashboardLayout),
      };
    } catch {
      // Fall back to local seeded state while the backend-truth migration is phased in.
    }
  }

  return {
    claims: cloneClaims(scopedClaims(activeClaims(), userId)),
    thresholds: cloneThresholds(),
    uploadRecords: cloneUploadRecords(),
    analyticsConfig: cloneAnalyticsConfig(),
    reminderNotes: cloneReminderNotes(),
    comparisonSeries: structuredClone(buildComparisonSeriesFromUploads(userId)),
    sentimentSeries: cloneSentimentSeries(),
    userDashboardLayout: cloneUserDashboardLayout(userId),
  };
}

export async function getDashboardSentimentSeries(): Promise<DashboardSentimentPoint[]> {
  return cloneSentimentSeries();
}

export async function updateDashboardSentimentSeries(series: DashboardSentimentPoint[]): Promise<DashboardSentimentPoint[]> {
  dashboardSentimentSeriesStore = structuredClone(series);
  return cloneSentimentSeries();
}

export async function getUserDashboardLayout(userId: string): Promise<UserDashboardLayout> {
  return cloneUserDashboardLayout(userId);
}

export async function updateUserDashboardLayout(userId: string, layout: UserDashboardLayout): Promise<UserDashboardLayout> {
  userDashboardLayoutsStore[userId] = structuredClone({
    ...layout,
    userId,
    updatedAt: new Date().toISOString(),
  });
  return cloneUserDashboardLayout(userId);
}

export async function resetUserDashboardLayout(userId: string): Promise<UserDashboardLayout> {
  userDashboardLayoutsStore[userId] = {
    userId,
    tools: structuredClone(defaultDashboardTools),
    updatedAt: new Date().toISOString(),
  };
  return cloneUserDashboardLayout(userId);
}

export async function getClaims(userId = getWorkspaceSession().userId): Promise<ClaimRecord[]> {
  if (shouldUseBackendReads()) {
    try {
      return await requestBackend<ClaimRecord[]>("/api/claims?mode=active");
    } catch {
      // Fall back to local seeded state while the backend-truth migration is phased in.
    }
  }
  return cloneClaims(scopedClaims(activeClaims(), userId));
}

export async function getStoredClaims(userId = getWorkspaceSession().userId): Promise<ClaimRecord[]> {
  if (shouldUseBackendReads()) {
    try {
      return await requestBackend<ClaimRecord[]>("/api/claims?mode=stored");
    } catch {
      // Fall back to local seeded state while the backend-truth migration is phased in.
    }
  }
  return cloneClaims(scopedClaims(storedClaims(), userId));
}

export async function getDeletedClaims(userId = getWorkspaceSession().userId): Promise<ClaimRecord[]> {
  if (shouldUseBackendReads()) {
    try {
      return await requestBackend<ClaimRecord[]>("/api/claims?mode=deleted");
    } catch {
      // Fall back to local seeded state while the backend-truth migration is phased in.
    }
  }
  return cloneClaims(scopedClaims(deletedClaims(), userId));
}

export async function getThresholds(): Promise<ManagerThresholds> {
  return cloneThresholds();
}

export async function getNoteTemplate(): Promise<NoteTemplate> {
  return cloneTemplate();
}

export async function getClaimNoteTemplate(claimId: string): Promise<NoteTemplate> {
  return structuredClone(claimNoteTemplateOverridesStore[claimId] ?? noteTemplateStore);
}

export async function getCannedPhrases(): Promise<CannedPhrase[]> {
  return clonePhrases();
}

export async function getClaimPhrases(
  claimId: string,
  claimSteps: ClaimStep[],
  lossType: CannedPhrase["lossType"] = "all",
): Promise<CannedPhrase[]> {
  return claimSteps.flatMap((step) =>
    step.items.map((item) => ({
      lossType,
      checklistItemKey: item.key,
      canned: findClaimPhrase(claimId, item.key, lossType) ?? item.label,
    })),
  );
}

export async function getChecklistBlueprint(): Promise<ClaimStep[]> {
  return cloneBlueprint();
}

export async function getManagerHints(): Promise<ManagerHint[]> {
  return cloneHints();
}

export async function getManagerSuggestions(): Promise<ManagerSuggestion[]> {
  return cloneSuggestions();
}

export async function getManagerUploadRecords(): Promise<UploadReviewRecord[]> {
  return cloneUploadRecords();
}

export async function updateManagerUploadRecords(records: UploadReviewRecord[]): Promise<UploadReviewRecord[]> {
  uploadRecordsStore = structuredClone(records);
  return cloneUploadRecords();
}

export async function getDashboardAnalyticsConfig(): Promise<DashboardAnalyticsConfig> {
  return cloneAnalyticsConfig();
}

export async function updateDashboardAnalyticsConfig(config: DashboardAnalyticsConfig): Promise<DashboardAnalyticsConfig> {
  analyticsConfigStore = structuredClone(config);
  return cloneAnalyticsConfig();
}

export async function getDashboardReminderNotes(): Promise<DashboardReminderNote[]> {
  return cloneReminderNotes();
}

export async function updateDashboardReminderNotes(notes: DashboardReminderNote[]): Promise<DashboardReminderNote[]> {
  dashboardReminderNotesStore = structuredClone(notes);
  return cloneReminderNotes();
}

export async function getAccessPortalPayload(): Promise<AccessPortalPayload> {
  syncLicenseSummaryCounts();
  return {
    plans: cloneLicensePlans(),
    licenseSummary: cloneLicenseSummary(),
    accessRequests: cloneAccessRequests(),
    registeredUsers: cloneRegisteredUsers(),
    paymentRecords: structuredClone(paymentRecordsStore),
    developerOverview: structuredClone(developerOverviewStore),
    developerTimeline: structuredClone(developerTimelineStore),
    sandboxState: structuredClone(commercialSandboxStateStore),
    journey: [
      {
        id: "request",
        label: "Request workspace",
        description: "Choose the plan, seat range, and deployment posture for the tenant.",
      },
      {
        id: "payment",
        label: "Payment received",
        description: "Commercial approval or invoice confirmation should move the request into provisioning.",
      },
      {
        id: "provisioning",
        label: "Workspace provisioned",
        description: "Create the tenant shell, manager access URL, and identity settings.",
      },
      {
        id: "access",
        label: "Access granted",
        description: "Grant the manager access and unlock invitations for adjusters.",
      },
    ],
    accessGrantingRules: [
      "Do not grant manager access until payment is marked received.",
      "Provisioning should create a workspace URL, tenant record, and initial manager identity shell.",
      "SSO or local invite configuration should be completed before adjuster invitations go out.",
      "Managers should receive the access URL, onboarding checklist, and invitation controls as part of the post-payment handoff.",
    ],
  };
}

export async function submitAccessRequest(input: AccessRequestInput): Promise<AccessRequestRecord> {
  const request: AccessRequestRecord = {
    id: `access-request-${Date.now()}`,
    organizationId: "org-1",
    companyName: input.companyName.trim(),
    contactName: input.contactName.trim(),
    contactEmail: input.contactEmail.trim(),
    requestedPlanId: input.requestedPlanId,
    desiredSeatCount: input.desiredSeatCount,
    notes: input.notes?.trim() || undefined,
    status: "requested",
    createdAt: new Date().toISOString(),
  };
  accessRequestsStore = [request, ...accessRequestsStore];
  tenantLicenseSummaryStore = {
    ...tenantLicenseSummaryStore,
    tenantName: request.companyName,
    planId: request.requestedPlanId,
    seatCount: request.desiredSeatCount,
    status: "payment_pending",
    provisioningStage: "request_received",
  };
  commercialSandboxStateStore = {
    ...commercialSandboxStateStore,
    mode: "seeded",
    active: false,
  };
  setWorkspaceTenantAccessStatus("payment_pending");
  return structuredClone(request);
}

export async function activateAccessRequest(requestId: string): Promise<AccessRequestRecord | null> {
  const request = accessRequestsStore.find((entry) => entry.id === requestId);
  if (!request) return null;
  request.status = "active";
  request.paidAt = request.paidAt ?? new Date().toISOString();
  request.provisionedAt = new Date().toISOString();
  tenantLicenseSummaryStore = {
    ...tenantLicenseSummaryStore,
    tenantName: request.companyName,
    planId: request.requestedPlanId,
    seatCount: request.desiredSeatCount,
    status: "active",
    provisioningStage: "live",
    accessUrl: tenantLicenseSummaryStore.accessUrl ?? "https://demo.allin.local/workspace",
    paidThroughDate: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().slice(0, 10),
  };
  const plan = licensePlansStore.find((entry) => entry.id === request.requestedPlanId);
  const paymentAmount = !plan
    ? 0
    : plan.id === "plan-individual"
      ? 40
      : plan.id === "plan-operations-pro"
        ? request.desiredSeatCount * 69 * 12
        : plan.id === "plan-enterprise-mode"
          ? request.desiredSeatCount * 111 * 12
          : 18500;
  paymentRecordsStore = [
    {
      id: `payment-${Date.now()}`,
      organizationId: "org-1",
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
    },
    ...paymentRecordsStore,
  ];
  const currentMonth = new Date(request.paidAt).toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  const timelinePoint = developerTimelineStore.find((entry) => entry.monthLabel === currentMonth) ?? developerTimelineStore[developerTimelineStore.length - 1];
  if (timelinePoint) {
    timelinePoint.paymentsCollected += 1;
    timelinePoint.revenue += paymentAmount;
    timelinePoint.paidAccounts += 1;
    timelinePoint.newWorkspaces += 1;
    timelinePoint.grantedUsers = Math.max(timelinePoint.grantedUsers, tenantLicenseSummaryStore.activeUserCount);
    timelinePoint.monthlyActiveUsers = Math.max(timelinePoint.monthlyActiveUsers, Math.round(timelinePoint.grantedUsers * 0.72));
    timelinePoint.engagementRate = Number(((timelinePoint.monthlyActiveUsers / Math.max(timelinePoint.grantedUsers, 1)) * 100).toFixed(1));
  }
  developerOverviewStore = summarizeCommercialTimeline(developerTimelineStore, paymentRecordsStore);
  developerOverviewStore = {
    ...developerOverviewStore,
    grantedUsers: tenantLicenseSummaryStore.activeUserCount,
    monthlyActiveUsers: Math.max(developerOverviewStore.monthlyActiveUsers, Math.round(tenantLicenseSummaryStore.activeUserCount * 0.75)),
  };
  commercialSandboxStateStore = {
    mode: "seeded",
    active: false,
    windowMonths: 18,
  };
  setWorkspaceTenantAccessStatus("active");
  const managerUser = getRegisteredWorkspaceUsers().find((user) => user.role === "manager");
  if (managerUser && !managerUser.accessGranted) {
    setRegisteredWorkspaceUserAccess(managerUser.loginName, true);
  }
  syncLicenseSummaryCounts();
  return structuredClone(request);
}

export async function generateAccessPortalSandboxData(): Promise<AccessPortalPayload> {
  const sandbox = buildSandboxCommercialModel(Math.floor(Math.random() * 8) + 1);
  paymentRecordsStore = structuredClone(sandbox.paymentRecords);
  developerTimelineStore = structuredClone(sandbox.developerTimeline);
  developerOverviewStore = structuredClone(sandbox.developerOverview);
  commercialSandboxStateStore = structuredClone(sandbox.sandboxState);
  return getAccessPortalPayload();
}

export async function getDashboardComparisonSeries(): Promise<DashboardComparisonPoint[]> {
  return cloneComparisonSeries();
}

export async function updateDashboardComparisonSeries(series: DashboardComparisonPoint[]): Promise<DashboardComparisonPoint[]> {
  dashboardComparisonSeriesStore = structuredClone(series);
  return cloneComparisonSeries();
}

export async function getManagerMetricDefinitions(): Promise<ManagerMetricDefinition[]> {
  return cloneManagerMetrics();
}

export async function updateManagerMetricDefinitions(metrics: ManagerMetricDefinition[]): Promise<ManagerMetricDefinition[]> {
  managerMetricDefinitionsStore = structuredClone(metrics);
  return cloneManagerMetrics();
}

export async function getSandboxStatus(): Promise<{ active: boolean; claimCount: number; uploadRecordCount: number; profile: SandboxPerformanceProfile; runId: string }> {
  return {
    active: readSandboxPreference(),
    claimCount: activeClaims().length,
    uploadRecordCount: uploadRecordsStore.length,
    profile: readSandboxPerformanceProfile(),
    runId: readSandboxRunId(),
  };
}

export async function enableSandboxMode(): Promise<{ active: boolean; claimCount: number; uploadRecordCount: number; profile: SandboxPerformanceProfile; runId: string }> {
  writeSandboxPreference(true);
  writeSandboxRunId(createSandboxRunId());
  resetSandboxAwareStores(true);
  broadcastDataReset();
  return getSandboxStatus();
}

export async function disableSandboxMode(): Promise<{ active: boolean; claimCount: number; uploadRecordCount: number; profile: SandboxPerformanceProfile; runId: string }> {
  writeSandboxPreference(false);
  resetSandboxAwareStores(false);
  broadcastDataReset();
  return getSandboxStatus();
}

export async function setSandboxPerformanceProfile(profile: SandboxPerformanceProfile): Promise<{ active: boolean; claimCount: number; uploadRecordCount: number; profile: SandboxPerformanceProfile; runId: string }> {
  writeSandboxPerformanceProfile(profile);
  if (readSandboxPreference()) {
    resetSandboxAwareStores(true);
    writeSandboxRunId(createSandboxRunId());
    broadcastDataReset();
  }
  return getSandboxStatus();
}

export async function randomizeSandboxMode(): Promise<{ active: boolean; claimCount: number; uploadRecordCount: number; profile: SandboxPerformanceProfile; runId: string }> {
  writeSandboxPreference(true);
  writeSandboxPerformanceProfile(Math.random() > 0.5 ? "winning" : "missing");
  writeSandboxRunId(createSandboxRunId());
  resetSandboxAwareStores(true);
  broadcastDataReset();
  return getSandboxStatus();
}

export async function createBlankClaim(): Promise<ClaimRecord> {
  return createClaimFromIntake(makeBlankClaim());
}

export async function createClaimFromIntake(input: IntakeClaimInput): Promise<ClaimRecord> {
  const now = new Date().toISOString();
  const session = getWorkspaceSession();
  const record: ClaimRecord = {
    id: `claim-${Date.now()}`,
    organizationId: "org-1",
    claimNumber: input.claimNumber || `DRAFT-${Date.now()}`,
    policyNumber: input.policyNumber || "Pending",
    policyInceptionDate: input.policyInceptionDate || "",
    insuredName: input.insuredName || "Pending insured",
    lossType: input.lossType,
    policyType: input.policyType || "Pending",
    status: input.status,
    closureCode: "",
    lossDate: input.lossDate,
    notificationDate: input.notificationDate,
    assignmentDate: input.assignmentDate,
    contactDate: input.contactDate || "",
    inspectionDate: input.inspectionDate || "",
    paymentDate: input.paymentDate || "",
    phone: input.phone || "Pending",
    email: input.email || "Pending",
    address: input.address || "Pending",
    description: input.description || "Pending description",
    concerns: input.concerns || "Pending concerns",
    nextAction: input.nextAction || "Set next action",
    assignedUserId: input.assignedUserId || (session.role === "adjuster" ? session.userId : "user-adjuster-demo"),
    assignedDisplayName:
      input.assignedDisplayName
      || (session.role === "adjuster" ? session.displayName : getWorkspaceProfileByUserId("user-adjuster-demo")?.displayName)
      || "Assigned adjuster",
    starred: input.starred,
    underReview: input.underReview,
    featured: false,
    limits: input.limits,
    steps: buildStarterSteps(),
    pinnedNotes: [
      {
        id: `note-${Date.now()}`,
        body: "Pinned note created from intake review.",
        createdAt: now,
      },
    ],
    actionItems: input.nextAction
      ? [
          {
            id: `action-${Date.now()}`,
            text: input.nextAction,
            dueDate: input.inspectionDate || input.contactDate || undefined,
            completed: false,
            createdAt: now,
          },
        ]
      : [],
    history: [
      {
        id: `history-${Date.now()}`,
        eventType: "claim.created",
        message: "Claim created from FNOL intake wizard.",
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  claimsStore.unshift(record);
  return record;
}

export async function updateNoteTemplate(template: NoteTemplate): Promise<NoteTemplate> {
  noteTemplateStore = structuredClone(template);
  return cloneTemplate();
}

export async function resetNoteTemplate(): Promise<NoteTemplate> {
  noteTemplateStore = structuredClone(mockNoteTemplate);
  return cloneTemplate();
}

export async function updateClaimNoteTemplate(claimId: string, template: NoteTemplate): Promise<NoteTemplate> {
  claimNoteTemplateOverridesStore[claimId] = structuredClone(template);
  return structuredClone(claimNoteTemplateOverridesStore[claimId]);
}

export async function resetClaimNoteTemplate(claimId: string): Promise<NoteTemplate> {
  delete claimNoteTemplateOverridesStore[claimId];
  return structuredClone(noteTemplateStore);
}

export async function updateCannedPhrase(
  checklistItemKey: ClaimStepItemKey,
  canned: string,
  lossType: CannedPhrase["lossType"] = "all",
): Promise<CannedPhrase[]> {
  const existing = cannedPhrasesStore.find(
    (phrase) => phrase.checklistItemKey === checklistItemKey && phrase.lossType === lossType,
  );
  if (existing) {
    existing.canned = canned;
  } else {
    cannedPhrasesStore.push({ lossType, checklistItemKey, canned });
  }
  return clonePhrases();
}

export async function resetCannedPhrase(
  checklistItemKey: ClaimStepItemKey,
  lossType: CannedPhrase["lossType"] = "all",
): Promise<CannedPhrase[]> {
  const fallback = mockCannedPhrases.find(
    (phrase) => phrase.checklistItemKey === checklistItemKey && phrase.lossType === lossType,
  );
  const existingIndex = cannedPhrasesStore.findIndex(
    (phrase) => phrase.checklistItemKey === checklistItemKey && phrase.lossType === lossType,
  );

  if (fallback) {
    if (existingIndex >= 0) {
      cannedPhrasesStore[existingIndex] = structuredClone(fallback);
    } else {
      cannedPhrasesStore.push(structuredClone(fallback));
    }
  } else if (existingIndex >= 0) {
    cannedPhrasesStore.splice(existingIndex, 1);
  }

  return clonePhrases();
}

export async function updateClaimCannedPhrase(claimId: string, checklistItemKey: ClaimStepItemKey, canned: string): Promise<CannedPhrase[]> {
  claimPhraseOverridesStore[claimId] = {
    ...(claimPhraseOverridesStore[claimId] ?? {}),
    [checklistItemKey]: canned,
  };
  const claim = getClaim(claimId);
  if (!claim) return [];
  return getClaimPhrases(claimId, claim.steps, claim.lossType);
}

export async function resetClaimCannedPhrase(claimId: string, checklistItemKey: ClaimStepItemKey): Promise<CannedPhrase[]> {
  if (claimPhraseOverridesStore[claimId]) {
    delete claimPhraseOverridesStore[claimId][checklistItemKey];
    if (!Object.keys(claimPhraseOverridesStore[claimId]).length) {
      delete claimPhraseOverridesStore[claimId];
    }
  }
  const claim = getClaim(claimId);
  if (!claim) return [];
  return getClaimPhrases(claimId, claim.steps, claim.lossType);
}

export async function addChecklistItem(stepKey: ClaimStepKey, label: string): Promise<ClaimStep[]> {
  const blueprintStep = checklistBlueprintStore.find((step) => step.key === stepKey);
  if (!blueprintStep || !label.trim()) return cloneBlueprint();

  const newItem: ClaimStepItem = { key: buildItemKey(label), label: label.trim(), checked: false };
  blueprintStep.items.push(newItem);
  cannedPhrasesStore.push({ lossType: "all", checklistItemKey: newItem.key, canned: sentenceCase(label) });

  activeClaims().forEach((claim) => {
    const claimStep = claim.steps.find((step) => step.key === stepKey);
    if (claimStep) {
      claimStep.items.push(structuredClone(newItem));
      logHistory(claim, "checklist.template", `Checklist item added to ${claimStep.label}: ${newItem.label}`);
    }
  });

  return cloneBlueprint();
}

export async function addClaimChecklistItem(claimId: string, stepKey: ClaimStepKey, label: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  const claimStep = claim?.steps.find((step) => step.key === stepKey);
  if (!claim || !claimStep || !label.trim()) return null;

  const newItem: ClaimStepItem = { key: buildItemKey(label), label: label.trim(), checked: false };
  claimStep.items.push(newItem);
  claimPhraseOverridesStore[claimId] = {
    ...(claimPhraseOverridesStore[claimId] ?? {}),
    [newItem.key]: sentenceCase(label),
  };
  logHistory(claim, "checklist.claim-template", `Claim-specific checklist item added to ${claimStep.label}: ${newItem.label}`);
  return cloneClaim(claim);
}

export async function removeChecklistItem(stepKey: ClaimStepKey, itemKey: ClaimStepItemKey): Promise<ClaimStep[]> {
  const blueprintStep = checklistBlueprintStore.find((step) => step.key === stepKey);
  if (!blueprintStep) return cloneBlueprint();

  blueprintStep.items = blueprintStep.items.filter((item) => item.key !== itemKey);
  cannedPhrasesStore = cannedPhrasesStore.filter((phrase) => phrase.checklistItemKey !== itemKey);

  activeClaims().forEach((claim) => {
    const claimStep = claim.steps.find((step) => step.key === stepKey);
    if (claimStep) {
      claimStep.items = claimStep.items.filter((item) => item.key !== itemKey);
      logHistory(claim, "checklist.template", `Checklist item removed from ${claimStep.label}.`);
    }
  });

  return cloneBlueprint();
}

export async function removeClaimChecklistItem(claimId: string, stepKey: ClaimStepKey, itemKey: ClaimStepItemKey): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  const claimStep = claim?.steps.find((step) => step.key === stepKey);
  if (!claim || !claimStep) return null;

  claimStep.items = claimStep.items.filter((item) => item.key !== itemKey);
  if (claimPhraseOverridesStore[claimId]) {
    delete claimPhraseOverridesStore[claimId][itemKey];
  }
  logHistory(claim, "checklist.claim-template", `Claim-specific checklist item removed from ${claimStep.label}.`);
  return cloneClaim(claim);
}

export async function updateManagerHint(hintId: string, body: string): Promise<ManagerHint[]> {
  const hint = managerHintsStore.find((entry) => entry.id === hintId);
  if (hint) {
    hint.body = body.trim();
    hint.updatedAt = new Date().toISOString();
  }
  return cloneHints();
}

export async function upsertManagerHint(lossType: ManagerHint["lossType"], stepKey: ManagerHint["stepKey"], body: string): Promise<ManagerHint[]> {
  const existing = managerHintsStore.find((entry) => entry.lossType === lossType && entry.stepKey === stepKey);
  if (existing) {
    existing.body = body.trim();
    existing.updatedAt = new Date().toISOString();
  } else {
    managerHintsStore.push({
      id: `hint-${lossType}-${stepKey}`,
      organizationId: "org-1",
      lossType,
      stepKey,
      body: body.trim(),
      updatedAt: new Date().toISOString(),
    });
  }
  return cloneHints();
}

export async function upsertManagerSuggestion(
  lossType: ManagerSuggestion["lossType"],
  stepKey: ManagerSuggestion["stepKey"],
  checklistItemKey: ManagerSuggestion["checklistItemKey"],
  body: string,
): Promise<ManagerSuggestion[]> {
  const existing = managerSuggestionsStore.find(
    (entry) =>
      entry.lossType === lossType &&
      entry.stepKey === stepKey &&
      entry.checklistItemKey === checklistItemKey,
  );
  if (existing) {
    existing.body = body.trim();
    existing.updatedAt = new Date().toISOString();
  } else {
    managerSuggestionsStore.push({
      id: `suggestion-${lossType}-${stepKey}-${checklistItemKey}`,
      organizationId: "org-1",
      lossType,
      stepKey,
      checklistItemKey,
      body: body.trim(),
      updatedAt: new Date().toISOString(),
    });
  }
  return cloneSuggestions();
}

export async function updateThresholds(next: ManagerThresholds): Promise<ManagerThresholds> {
  thresholdsStore = structuredClone(next);
  return cloneThresholds();
}

export async function updateClaimStatus(claimId: string, status: ClaimStatus): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;

  claim.status = status;
  if (status !== "closed") {
    claim.deletedAt = undefined;
  }
  logHistory(claim, "claim.status", `Claim status updated to ${status}.`);
  return cloneClaim(claim);
}

export async function restoreStoredClaim(claimId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;
  claim.deletedAt = undefined;
  claim.status = "open";
  logHistory(claim, "claim.restore", "Stored claim restored to open inventory.");
  return cloneClaim(claim);
}

export async function deleteClaim(claimId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;
  claim.deletedAt = new Date().toISOString();
  logHistory(claim, "claim.delete", "Claim moved to deleted claims.");
  return cloneClaim(claim);
}

export async function permanentlyDeleteStoredClaim(claimId: string): Promise<boolean> {
  const index = claimsStore.findIndex((claim) => claim.id === claimId);
  if (index === -1) return false;
  claimsStore.splice(index, 1);
  return true;
}

export async function emptyDeletedClaims(): Promise<number> {
  const before = claimsStore.length;
  for (let index = claimsStore.length - 1; index >= 0; index -= 1) {
    if (claimsStore[index].deletedAt) {
      claimsStore.splice(index, 1);
    }
  }
  return before - claimsStore.length;
}

export async function toggleClaimStar(claimId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;
  claim.starred = !claim.starred;
  logHistory(claim, "claim.star", `${claim.starred ? "Starred" : "Unstarred"} claim.`);
  return cloneClaim(claim);
}

export async function toggleClaimUnderReview(claimId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;
  claim.underReview = !claim.underReview;
  logHistory(claim, "claim.review", `${claim.underReview ? "Marked under review" : "Removed from under review"}.`);
  return cloneClaim(claim);
}

export async function updateClaimStageOverride(
  claimId: string,
  tone: ClaimRecord["claimStageOverride"],
): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;
  claim.claimStageOverride = tone;
  logHistory(
    claim,
    "claim.stage-override",
    tone ? `Manager stage override set to ${tone}.` : "Manager stage override cleared.",
  );
  return cloneClaim(claim);
}

export async function updateStepNotes(claimId: string, stepKey: ClaimStepKey, notes: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  const step = claim?.steps.find((entry) => entry.key === stepKey);
  if (!claim || !step) return null;

  step.notes = notes;
  logHistory(claim, "claim.step-note", `Updated notes for ${step.label}.`);
  return cloneClaim(claim);
}

export async function toggleChecklistItem(claimId: string, stepKey: string, itemKey: ClaimStepItemKey): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;

  const step = claim.steps.find((entry) => entry.key === stepKey);
  const item = step?.items.find((entry) => entry.key === itemKey);
  if (!step || !item) return null;

  item.checked = !item.checked;
  item.checkedAt = item.checked ? new Date().toISOString() : undefined;
  const phrase = findClaimPhrase(claim.id, item.key, claim.lossType) ?? item.label;
  logHistory(claim, "claim.checklist", `${item.checked ? "Completed" : "Reopened"} checklist item: ${phrase}`);
  return cloneClaim(claim);
}

export async function addPinnedNote(claimId: string, body: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim || !body.trim()) return null;

  claim.pinnedNotes.unshift({ id: `note-${Date.now()}`, body: body.trim(), createdAt: new Date().toISOString() });
  logHistory(claim, "claim.note", "Pinned note added.");
  return cloneClaim(claim);
}

export async function deletePinnedNote(claimId: string, noteId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;
  claim.pinnedNotes = claim.pinnedNotes.filter((note) => note.id !== noteId);
  logHistory(claim, "claim.note", "Pinned note deleted.");
  return cloneClaim(claim);
}

export async function addActionItem(claimId: string, text: string, dueDate?: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim || !text.trim()) return null;

  claim.actionItems.unshift({
    id: `action-${Date.now()}`,
    text: text.trim(),
    dueDate: dueDate || undefined,
    completed: false,
    createdAt: new Date().toISOString(),
  });
  logHistory(claim, "claim.action", "Action plan item added.");
  return cloneClaim(claim);
}

export async function deleteActionItem(claimId: string, actionId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;
  claim.actionItems = claim.actionItems.filter((item) => item.id !== actionId);
  logHistory(claim, "claim.action", "Action plan item deleted.");
  return cloneClaim(claim);
}

export async function toggleActionItem(claimId: string, actionId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  const action = claim?.actionItems.find((item) => item.id === actionId);
  if (!claim || !action) return null;

  action.completed = !action.completed;
  action.completedAt = action.completed ? new Date().toISOString() : undefined;
  logHistory(claim, "claim.action", `${action.completed ? "Completed" : "Reopened"} action plan: ${action.text}`);
  return cloneClaim(claim);
}

export async function markClaimInspectionCompleted(claimId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;

  const nextValue = claim.inspectionDate ? "" : new Date().toISOString().slice(0, 10);
  claim.inspectionDate = nextValue;
  logHistory(claim, "claim.milestone", nextValue ? "Inspection completed milestone recorded." : "Inspection completed milestone cleared.");
  return cloneClaim(claim);
}

export async function markClaimContacted(claimId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;

  const nextValue = claim.contactDate ? "" : new Date().toISOString().slice(0, 10);
  claim.contactDate = nextValue;
  logHistory(claim, "claim.milestone", nextValue ? "Contact milestone recorded." : "Contact milestone cleared.");
  return cloneClaim(claim);
}

export async function markClaimPaymentMade(claimId: string): Promise<ClaimRecord | null> {
  const claim = getClaim(claimId);
  if (!claim) return null;

  const nextValue = claim.paymentDate ? "" : new Date().toISOString().slice(0, 10);
  claim.paymentDate = nextValue;
  logHistory(claim, "claim.milestone", nextValue ? "Payment made milestone recorded." : "Payment made milestone cleared.");
  return cloneClaim(claim);
}

export async function getGeneratedNote(claimId: string): Promise<string> {
  const claim = getClaim(claimId);
  if (!claim) return "";
  return buildGeneratedNote(claim);
}
