import type {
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
  ManagerHint,
  ManagerMetricDefinition,
  ManagerThresholds,
  NoteTemplate,
  UploadReviewRecord,
  UserDashboardLayout,
} from "../../../shared/src";
import { buildSandboxClaims, mockCannedPhrases, mockClaims, mockNoteTemplate, mockThresholds } from "../data/mockData";
import { buildSandboxUploadRecords } from "../lib/analytics";
import { getWorkspaceSession } from "./session";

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
type SandboxPerformanceProfile = "winning" | "missing";

function isBrowser() {
  return typeof window !== "undefined";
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

function jitterMetric(value: number, direction: 1 | -1, digits = 0) {
  const adjusted = value * (1 + randomPercentOffset() * direction);
  return Number(adjusted.toFixed(digits));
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
    updatedAt: new Date().toISOString(),
  },
  {
    id: "note-monthly-1",
    cadence: "monthly",
    title: "Monthly reminder",
    body: "Use the manager hints above each checklist step and keep customer-facing explanations simple, specific, and documented in the file note.",
    updatedAt: new Date().toISOString(),
  },
];
const defaultDashboardTools: UserDashboardLayout["tools"] = [
  { id: "operational-snapshot", title: "Operational Snapshot", visible: true, size: "full" },
  { id: "user-vs-team", title: "User Vs Team", visible: true, size: "full" },
  { id: "team-reminders", title: "Team Reminders", visible: true, size: "half" },
  { id: "customer-voice", title: "Customer Voice Mix", visible: true, size: "half" },
  { id: "starred-claims", title: "Starred Claims", visible: true, size: "half" },
  { id: "needs-review", title: "Needs Review", visible: true, size: "half" },
  { id: "claim-stage-mix", title: "Claim Stage Mix", visible: true, size: "half" },
  { id: "promoter-trend", title: "Promoter Trend", visible: true, size: "half" },
  { id: "language-signals", title: "Language Signals", visible: true, size: "full" },
];
let userDashboardLayoutsStore: Record<string, UserDashboardLayout> = {
  "user-adjuster-demo": {
    userId: "user-adjuster-demo",
    tools: structuredClone(defaultDashboardTools),
    updatedAt: new Date().toISOString(),
  },
  "user-manager-demo": {
    userId: "user-manager-demo",
    tools: structuredClone(defaultDashboardTools),
    updatedAt: new Date().toISOString(),
  },
};
const baseDashboardComparisonSeries: DashboardComparisonPoint[] = [
  { label: "Apr 25", userTimeToPay: 13, teamTimeToPay: 16, userQuality: 72, teamQuality: 68 },
  { label: "May 25", userTimeToPay: 12, teamTimeToPay: 15, userQuality: 76, teamQuality: 70 },
  { label: "Jun 25", userTimeToPay: 12, teamTimeToPay: 14, userQuality: 79, teamQuality: 73 },
  { label: "Jul 25", userTimeToPay: 11, teamTimeToPay: 14, userQuality: 82, teamQuality: 75 },
  { label: "Aug 25", userTimeToPay: 10, teamTimeToPay: 13, userQuality: 84, teamQuality: 77 },
  { label: "Sep 25", userTimeToPay: 11, teamTimeToPay: 13, userQuality: 80, teamQuality: 74 },
  { label: "Oct 25", userTimeToPay: 10, teamTimeToPay: 12, userQuality: 85, teamQuality: 79 },
  { label: "Nov 25", userTimeToPay: 9, teamTimeToPay: 12, userQuality: 87, teamQuality: 81 },
  { label: "Dec 25", userTimeToPay: 9, teamTimeToPay: 11, userQuality: 89, teamQuality: 83 },
  { label: "Jan 26", userTimeToPay: 8, teamTimeToPay: 11, userQuality: 88, teamQuality: 82 },
  { label: "Feb 26", userTimeToPay: 8, teamTimeToPay: 10, userQuality: 91, teamQuality: 85 },
  { label: "Mar 26", userTimeToPay: 7, teamTimeToPay: 10, userQuality: 94, teamQuality: 87 },
];
let dashboardComparisonSeriesStore: DashboardComparisonPoint[] = readSandboxPreference()
  ? buildSandboxComparisonSeries(readSandboxPerformanceProfile())
  : structuredClone(baseDashboardComparisonSeries);
const baseDashboardSentimentSeries: DashboardSentimentPoint[] = [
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
];
let dashboardSentimentSeriesStore: DashboardSentimentPoint[] = structuredClone(baseDashboardSentimentSeries);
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

function buildSandboxComparisonSeries(profile: SandboxPerformanceProfile) {
  return baseDashboardComparisonSeries.map((entry, index) => {
    const userWinsThisMonth = profile === "winning" ? index % 4 !== 1 : index % 4 === 1;
    const timeBias: 1 | -1 = userWinsThisMonth ? -1 : 1;
    const qualityBias: 1 | -1 = userWinsThisMonth ? 1 : -1;
    const teamTimeBias: 1 | -1 = timeBias === -1 ? 1 : -1;
    const teamQualityBias: 1 | -1 = qualityBias === 1 ? -1 : 1;

    return {
      label: entry.label,
      userTimeToPay: clampNumber(jitterMetric(entry.userTimeToPay, timeBias, 1), 5.5, 18),
      teamTimeToPay: clampNumber(jitterMetric(entry.teamTimeToPay, teamTimeBias, 1), 6, 20),
      userQuality: clampNumber(jitterMetric(entry.userQuality, qualityBias), 68, 98),
      teamQuality: clampNumber(jitterMetric(entry.teamQuality, teamQualityBias), 66, 96),
    };
  });
}

function buildSandboxSentimentSeries() {
  return baseDashboardSentimentSeries.map((entry, index) => ({
    ...entry,
    promoters: clampNumber(entry.promoters + Math.floor(Math.random() * 4) - 1 + (index % 3 === 0 ? 1 : 0), 4, 16),
    detractors: clampNumber(entry.detractors + Math.floor(Math.random() * 3) - (index % 4 === 0 ? 1 : 0), 1, 8),
  }));
}

function resetSandboxAwareStores(sandboxActive: boolean) {
  claimsStore = sandboxActive ? buildSandboxClaimSeed() : buildBaselineClaims();
  uploadRecordsStore = structuredClone(buildSandboxUploadRecords());
  dashboardComparisonSeriesStore = sandboxActive
    ? buildSandboxComparisonSeries(readSandboxPerformanceProfile())
    : structuredClone(baseDashboardComparisonSeries);
  dashboardSentimentSeriesStore = sandboxActive
    ? buildSandboxSentimentSeries()
    : structuredClone(baseDashboardSentimentSeries);
  resetClaimDerivedState();
}

function buildStarterSteps(): ClaimRecord["steps"] {
  return structuredClone(normalizeBlueprint(checklistBlueprintStore));
}

function buildItemKey(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `item-${Date.now()}`;
}

function findPhrase(itemKey: ClaimStepItemKey) {
  return cannedPhrasesStore.find((phrase) => phrase.checklistItemKey === itemKey)?.canned;
}

function findClaimPhrase(claimId: string, itemKey: ClaimStepItemKey) {
  return claimPhraseOverridesStore[claimId]?.[itemKey] ?? findPhrase(itemKey);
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

function buildGeneratedNote(claim: ClaimRecord) {
  const noteTemplate = claimNoteTemplateOverridesStore[claim.id] ?? noteTemplateStore;
  const completedItems = claim.steps.flatMap((step) =>
    step.items.filter((item) => item.checked).map((item) => findClaimPhrase(claim.id, item.key) ?? item.label),
  );
  const stepNotes = claim.steps.filter((step) => step.notes.trim()).map((step) => `${step.label} note: ${step.notes}.`);
  const notesSection = claim.pinnedNotes.map((note) => note.body).join(" ");
  const planSection = claim.actionItems
    .map((item) => `${item.completed ? "Completed" : "Open"} action: ${item.text}${item.dueDate ? ` due ${item.dueDate}` : ""}.`)
    .join(" ");

  return [
    noteTemplate.intro,
    noteTemplate.transition,
    completedItems.length > 0 ? completedItems.join(" ") : "Initial handling plan created from intake.",
    stepNotes.join(" "),
    notesSection || "",
    planSection || "",
    `Insured concern focus: ${claim.concerns}.`,
    `Next action: ${claim.nextAction}.`,
    noteTemplate.closing,
  ]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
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
    displayName: "Alex Adjuster",
    loginName: "alex.adjuster",
    email: "alex.adjuster@allin.demo",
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

  if (!derivedSeries.length || derivedSeries.every((entry) => !entry.userTimeToPay && !entry.teamTimeToPay && !entry.userQuality && !entry.teamQuality)) {
    return cloneComparisonSeries();
  }

  return derivedSeries;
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
  const polished = lines.join(" ");
  return `Make this better for my file note. ${polished}`.replace(/\s+/g, " ").trim();
}

export async function getDashboardPayload(userId = "user-adjuster-demo"): Promise<DashboardPayload> {
  return {
    claims: cloneClaims(activeClaims()),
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

export async function getClaims(): Promise<ClaimRecord[]> {
  return cloneClaims(activeClaims());
}

export async function getStoredClaims(): Promise<ClaimRecord[]> {
  return cloneClaims(storedClaims());
}

export async function getDeletedClaims(): Promise<ClaimRecord[]> {
  return cloneClaims(deletedClaims());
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

export async function getClaimPhrases(claimId: string, claimSteps: ClaimStep[]): Promise<CannedPhrase[]> {
  return claimSteps.flatMap((step) =>
    step.items.map((item) => ({
      lossType: "all",
      checklistItemKey: item.key,
      canned: findClaimPhrase(claimId, item.key) ?? item.label,
    })),
  );
}

export async function getChecklistBlueprint(): Promise<ClaimStep[]> {
  return cloneBlueprint();
}

export async function getManagerHints(): Promise<ManagerHint[]> {
  return cloneHints();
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
    dashboardComparisonSeriesStore = buildSandboxComparisonSeries(profile);
    broadcastDataReset();
  }
  return getSandboxStatus();
}

export async function randomizeSandboxMode(): Promise<{ active: boolean; claimCount: number; uploadRecordCount: number; profile: SandboxPerformanceProfile; runId: string }> {
  writeSandboxPreference(true);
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

export async function updateClaimNoteTemplate(claimId: string, template: NoteTemplate): Promise<NoteTemplate> {
  claimNoteTemplateOverridesStore[claimId] = structuredClone(template);
  return structuredClone(claimNoteTemplateOverridesStore[claimId]);
}

export async function updateCannedPhrase(checklistItemKey: ClaimStepItemKey, canned: string): Promise<CannedPhrase[]> {
  const existing = cannedPhrasesStore.find((phrase) => phrase.checklistItemKey === checklistItemKey && phrase.lossType === "all");
  if (existing) {
    existing.canned = canned;
  } else {
    cannedPhrasesStore.push({ lossType: "all", checklistItemKey, canned });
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
  return getClaimPhrases(claimId, claim.steps);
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
  logHistory(claim, "claim.delete", "Claim moved to stored claims.");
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
  const phrase = findClaimPhrase(claim.id, item.key) ?? item.label;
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
