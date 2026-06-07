import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  ClaimRecord,
  ClaimStepKey,
  DashboardAnalyticsConfig,
  DashboardReminderNote,
  DashboardSentimentPoint,
  DashboardWidgetChartType,
  LossType,
  ManagerHint,
  ManagerSuggestion,
  ManagerMetricCategory,
  ManagerMetricDefinition,
  ManagerThresholds,
  ThemeFrequency,
  UploadAnalyticsSummary,
  UploadReviewRecord,
} from "../../../../shared/src";
import { PageIntro } from "../../components/PageIntro";
import { StatCard } from "../../components/StatCard";
import { buildSandboxUploadRecords, analyzeUploadRecords, parseWorkbookFile } from "../../lib/analytics";
import { daysBetween, evaluateClaimFlag } from "../../lib/metrics";
import {
  disableSandboxMode,
  enableSandboxMode,
  getClaims,
  getDashboardAnalyticsConfig,
  getDashboardReminderNotes,
  getDashboardSentimentSeries,
  getChecklistBlueprint,
  getManagerHints,
  getManagerSuggestions,
  getManagerMetricDefinitions,
  getManagerUploadRecords,
  getSandboxStatus,
  getThresholds,
  randomizeSandboxMode,
  SANDBOX_DATA_RESET_EVENT,
  updateDashboardAnalyticsConfig,
  updateDashboardReminderNotes,
  updateDashboardSentimentSeries,
  updateClaimStageOverride,
  updateManagerMetricDefinitions,
  updateManagerUploadRecords,
  upsertManagerHint,
  upsertManagerSuggestion,
  updateThresholds,
} from "../../services/api";
import { getWorkspaceSession } from "../../services/session";

type ManagerTab = "overview" | "manager-dashboard" | "analytics" | "hints" | "controls" | "hall" | "sandbox";
type InsightKey = "issues" | "strengths" | "detractors" | "promoters";

interface CollaborationComment {
  id: string;
  target: string;
  body: string;
  createdAt: string;
}

interface CollaborationTask {
  id: string;
  title: string;
  owner: string;
  dueDate: string;
  completed: boolean;
}

interface ActivityEntry {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
}

interface TeamMemberOption {
  id: string;
  name: string;
  email: string;
  login: string;
  reviewCount: number;
  monthCount: number;
  source: "imported" | "demo";
}

type TeamSortKey = "name" | "quality" | "handling" | "claims" | "review";

const managerTabs: { key: ManagerTab; label: string; description: string }[] = [
  { key: "overview", label: "Overview", description: "Executive view of live claims, coaching priorities, and current system impact." },
  { key: "manager-dashboard", label: "Manager Dash", description: "Team-level dashboard view with adjuster sorting, claim load, and support signals." },
  { key: "analytics", label: "Data", description: "Monthly uploads, AI trends, dashboard visuals, and drill-down summaries." },
  { key: "hints", label: "Hints", description: "Wizard-based guidance above step notes on the Claims side." },
  { key: "controls", label: "Controls", description: "Thresholds, scoring logic, and future metric design." },
  { key: "hall", label: "Hall", description: "Examples of strong handling that can teach without exposing PII." },
  { key: "sandbox", label: "Sandbox", description: "Safe dummy-data mode to test uploads, charts, and manager workflows." },
];

const metricCategories: ManagerMetricCategory[] = ["sla", "quality", "customer", "workflow", "financial"];
const hintSteps: { key: ClaimStepKey; label: string; stage: string }[] = [
  { key: "assignment", label: "Assignment", stage: "Stage 1" },
  { key: "contact", label: "Contact", stage: "Stage 2" },
  { key: "inspection", label: "Inspection", stage: "Stage 3" },
  { key: "estimate", label: "Estimate", stage: "Stage 4" },
  { key: "resolution", label: "Resolution", stage: "Stage 5" },
];
const hintLossTypes: LossType[] = ["water", "wind", "hail", "other"];
const demoTeamMembers: TeamMemberOption[] = [
  { id: "user-adjuster-demo", name: "Alan Adjuster (A)", email: "alan.adjuster@allin.demo", login: "alan.adjuster", reviewCount: 14, monthCount: 6, source: "demo" },
  { id: "user-adjuster-taylor", name: "Taylor Bennett (A)", email: "taylor.bennett@allin.demo", login: "taylor.bennett", reviewCount: 17, monthCount: 7, source: "demo" },
  { id: "user-adjuster-emma", name: "Emma Lawson (A)", email: "emma.lawson@allin.demo", login: "emma.lawson", reviewCount: 13, monthCount: 5, source: "demo" },
];

function aggregateByMonth(records: UploadReviewRecord[]) {
  const map = new Map<string, { quality: number; nps: number; count: number }>();
  records.forEach((record) => {
    const current = map.get(record.monthLabel) ?? { quality: 0, nps: 0, count: 0 };
    current.quality += record.qualityScore;
    current.nps += record.npsScore;
    current.count += 1;
    map.set(record.monthLabel, current);
  });
  return [...map.entries()].map(([label, value]) => ({
    label,
    quality: Math.round(value.quality / value.count),
    nps: Math.round(value.nps / value.count),
  }));
}

function normalizeManagerIdentity(value: string) {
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

function buildComparisonPreview(records: UploadReviewRecord[]) {
  const session = getWorkspaceSession();
  const grouped = new Map<string, UploadReviewRecord[]>();
  const loginName = normalizeManagerIdentity(session.loginName);
  const email = normalizeManagerIdentity(session.email);
  const displayName = normalizeManagerIdentity(session.displayName);

  records.forEach((record) => {
    const bucket = grouped.get(record.monthLabel) ?? [];
    bucket.push(record);
    grouped.set(record.monthLabel, bucket);
  });

  return [...grouped.entries()].map(([label, monthRecords]) => {
    const matched = monthRecords.filter((record) => {
      const recordLogin = normalizeManagerIdentity(record.reviewerLogin);
      const recordEmail = normalizeManagerIdentity(record.reviewerEmail);
      const recordName = normalizeManagerIdentity(record.reviewerName);
      return Boolean(recordLogin && recordLogin === loginName)
        || Boolean(recordEmail && recordEmail === email)
        || Boolean(recordName && recordName === displayName);
    });
    const focusRecords = matched.length ? matched : monthRecords.slice(0, 1);
    const average = (values: number[]) => (values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)) : 0);

    return {
      label,
      matchedCount: matched.length,
      userTimeToPay: average(focusRecords.map((record) => record.timeToPayDays).filter((value) => value > 0)),
      teamTimeToPay: average(monthRecords.map((record) => record.timeToPayDays).filter((value) => value > 0)),
      userQuality: Math.round(average(focusRecords.map((record) => record.qualityScore).filter((value) => value > 0))),
      teamQuality: Math.round(average(monthRecords.map((record) => record.qualityScore).filter((value) => value > 0))),
    };
  }).sort((left, right) => monthLabelToSortableValue(left.label) - monthLabelToSortableValue(right.label));
}

function summarizeImportedReviewers(records: UploadReviewRecord[]) {
  const map = new Map<string, { name: string; email: string; months: Set<string>; records: number }>();
  records.forEach((record) => {
    const key = record.reviewerLogin || record.reviewerEmail || record.reviewerName;
    const current = map.get(key) ?? {
      name: record.reviewerName || "Unknown reviewer",
      email: record.reviewerEmail || "",
      months: new Set<string>(),
      records: 0,
    };
    current.records += 1;
    current.months.add(record.monthLabel);
    map.set(key, current);
  });
  return [...map.entries()].map(([login, value]) => ({
    login,
    name: value.name,
    email: value.email,
    recordCount: value.records,
    monthCount: value.months.size,
  }));
}

function buildComparisonPreviewForIdentity(records: UploadReviewRecord[], selectedIdentity: string) {
  const normalizedIdentity = normalizeManagerIdentity(selectedIdentity);
  const grouped = new Map<string, UploadReviewRecord[]>();

  records.forEach((record) => {
    const bucket = grouped.get(record.monthLabel) ?? [];
    bucket.push(record);
    grouped.set(record.monthLabel, bucket);
  });

  return [...grouped.entries()].map(([label, monthRecords]) => {
    const matched = monthRecords.filter((record) =>
      normalizeManagerIdentity(record.reviewerLogin) === normalizedIdentity
      || normalizeManagerIdentity(record.reviewerEmail) === normalizedIdentity
      || normalizeManagerIdentity(record.reviewerName) === normalizedIdentity,
    );
    const focusRecords = matched.length ? matched : monthRecords.slice(0, 1);
    const average = (values: number[]) => (values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)) : 0);

    return {
      label,
      matchedCount: matched.length,
      userTimeToPay: average(focusRecords.map((record) => record.timeToPayDays).filter((value) => value > 0)),
      teamTimeToPay: average(monthRecords.map((record) => record.timeToPayDays).filter((value) => value > 0)),
      userQuality: Math.round(average(focusRecords.map((record) => record.qualityScore).filter((value) => value > 0))),
      teamQuality: Math.round(average(monthRecords.map((record) => record.qualityScore).filter((value) => value > 0))),
    };
  }).sort((left, right) => monthLabelToSortableValue(left.label) - monthLabelToSortableValue(right.label));
}

function buildSyntheticComparisonPreview(baseSeries: ReturnType<typeof buildComparisonPreview>, identityKey: string) {
  const seed = identityKey.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const handlingShift = (seed % 5) - 2;
  const qualityShift = (seed % 7) - 3;
  return baseSeries.map((entry, index) => ({
    ...entry,
    userTimeToPay: Math.max(4, Number((entry.userTimeToPay + handlingShift + ((index % 3) - 1) * 0.4).toFixed(1))),
    userQuality: Math.min(99, Math.max(55, entry.userQuality + qualityShift + ((index % 4) - 1))),
  }));
}

function buildTrendPath(values: number[]) {
  if (!values.length) return "";
  const max = Math.max(...values, 1);
  return values
    .map((value, index) => {
      const x = values.length === 1 ? 180 : (index / (values.length - 1)) * 360;
      const y = 150 - (value / max) * 120;
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
}

function getMetricCategoryTone(category: ManagerMetricCategory) {
  switch (category) {
    case "sla":
      return "blue";
    case "quality":
      return "green";
    case "customer":
      return "yellow";
    case "financial":
      return "red";
    default:
      return "slate";
  }
}

function getSupportiveFlagLabel(level?: number) {
  if (level === 3) return { label: "Needs review", tone: "red" };
  if (level === 2) return { label: "Watch closely", tone: "yellow" };
  return { label: "Opportunity to improve", tone: "green" };
}

function getClaimStageToneLabel(tone?: "green" | "yellow" | "red") {
  if (tone === "red") return "Needs Support";
  if (tone === "yellow") return "Watch";
  return "On Track";
}

function getManagerClaimStage(claim: ClaimRecord, thresholds: ManagerThresholds) {
  if (claim.claimStageOverride) return claim.claimStageOverride;
  const age = daysBetween(claim.notificationDate || claim.lossDate, new Date().toISOString().slice(0, 10)) ?? 0;
  if (age <= thresholds.stageMix.green) return "green";
  if (age <= thresholds.stageMix.yellow) return "yellow";
  return "red";
}

function buildThemeSentence(title: string, items: ThemeFrequency[], tone: "positive" | "negative") {
  if (!items.length) return `${title}: not enough uploaded data yet.`;
  const lead = items.slice(0, 3).map((item) => `${item.label} (${item.count})`).join(", ");
  return tone === "positive"
    ? `${title}: strongest signals are ${lead}. These are the behaviors to reinforce.`
    : `${title}: biggest recurring friction points are ${lead}. These should guide coaching and checklist updates.`;
}

function WordCloud({ words }: { words: ThemeFrequency[] }) {
  const max = Math.max(...words.map((word) => word.count), 1);
  return (
    <div className="word-cloud">
      {words.map((word) => (
        <span key={word.label} style={{ fontSize: `${0.82 + (word.count / max) * 1.08}rem` }}>
          {word.label}
        </span>
      ))}
    </div>
  );
}

function ToolPanel({
  title,
  subtitle,
  collapsed,
  onToggle,
  children,
}: {
  title: string;
  subtitle?: string;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="panel compact-tool-panel">
      <div className="section-heading">
        <div>
          <h3 style={{ margin: 0 }}>{title}</h3>
          {subtitle ? <div className="muted" style={{ marginTop: 6 }}>{subtitle}</div> : null}
        </div>
        <button type="button" className="collapse-button" onClick={onToggle}>
          {collapsed ? "+" : "-"}
        </button>
      </div>
      {!collapsed ? <div style={{ marginTop: 14 }}>{children}</div> : null}
    </section>
  );
}

function InsightCard({
  title,
  items,
  active,
  onClick,
}: {
  title: string;
  items: ThemeFrequency[];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={`manager-insight-card ${active ? "active" : ""}`} onClick={onClick}>
      <div className="manager-insight-head">
        <strong>{title}</strong>
        <span>{items[0] ? `${items[0].count} mentions` : "No data"}</span>
      </div>
      <div className="manager-chip-row">
        {items.slice(0, 3).map((item) => (
          <span key={item.label} className="manager-chip">
            {item.label}
          </span>
        ))}
      </div>
    </button>
  );
}

function formatTrendDirection(current: number, previous: number, invert = false) {
  const delta = current - previous;
  const improved = invert ? delta <= 0 : delta >= 0;
  return {
    text: `${delta >= 0 ? "+" : ""}${delta}`,
    tone: improved ? "up" : "down",
  };
}

export function ManagerPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ManagerTab>("overview");
  const [selectedInsight, setSelectedInsight] = useState<InsightKey>("issues");
  const [thresholds, setThresholds] = useState<ManagerThresholds | null>(null);
  const [hints, setHints] = useState<ManagerHint[]>([]);
  const [suggestions, setSuggestions] = useState<ManagerSuggestion[]>([]);
  const [activeHintLossType, setActiveHintLossType] = useState<LossType>("water");
  const [activeHintStepKey, setActiveHintStepKey] = useState<ClaimStepKey>("assignment");
  const [checklistBlueprint, setChecklistBlueprint] = useState<ClaimRecord["steps"]>([]);
  const [activeControlCategory, setActiveControlCategory] = useState<ManagerMetricCategory>("sla");
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [records, setRecords] = useState<UploadReviewRecord[]>([]);
  const [analyticsConfig, setAnalyticsConfig] = useState<DashboardAnalyticsConfig | null>(null);
  const [dashboardNotes, setDashboardNotes] = useState<DashboardReminderNote[]>([]);
  const [sentimentSeries, setSentimentSeries] = useState<DashboardSentimentPoint[]>([]);
  const [metricsLibrary, setMetricsLibrary] = useState<ManagerMetricDefinition[]>([]);
  const [sandboxActive, setSandboxActive] = useState(false);
  const [periodFilter, setPeriodFilter] = useState("all");
  const [claimTypeFilter, setClaimTypeFilter] = useState("all");
  const [selectedReviewerLogin, setSelectedReviewerLogin] = useState("team");
  const [teamSort, setTeamSort] = useState<TeamSortKey>("claims");
  const [comments, setComments] = useState<CollaborationComment[]>([]);
  const [tasks, setTasks] = useState<CollaborationTask[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [taskDraft, setTaskDraft] = useState({ title: "", owner: "", dueDate: "" });
  const [metricDraft, setMetricDraft] = useState({
    label: "",
    category: "workflow" as ManagerMetricCategory,
    description: "",
    target: "0",
    green: "0",
    yellow: "0",
  });
  const [dashboardNoteDraft, setDashboardNoteDraft] = useState({
    id: "",
    cadence: "weekly" as "weekly" | "monthly",
    audience: "team" as "team" | "adjuster",
    targetUserId: "team",
    targetDisplayName: "Whole team",
    title: "",
    body: "",
  });
  const [sentimentMonth, setSentimentMonth] = useState("Mar 26");
  const [saveMessage, setSaveMessage] = useState("");
  const [collapsedPanels, setCollapsedPanels] = useState<Record<string, boolean>>({
    teamWizard: false,
    executiveSummary: false,
    flaggedClaims: false,
    quickActions: false,
    uploads: false,
    dashboardControls: false,
    dashboardNotes: false,
    sentimentPulse: false,
    comparisonData: false,
    trendCharts: false,
    insightCards: false,
    wordClouds: false,
    drilldown: false,
    comments: false,
    tasks: false,
    activity: false,
    thresholds: false,
    metrics: false,
    hintsWizard: false,
    hall: false,
    sandbox: false,
  });

  function refreshManagerData() {
    void getThresholds().then(setThresholds);
    void getManagerHints().then(setHints);
    void getManagerSuggestions().then(setSuggestions);
    void getChecklistBlueprint().then(setChecklistBlueprint);
    void getClaims().then(setClaims);
    void getManagerUploadRecords().then((loaded) => setRecords(loaded.length ? loaded : buildSandboxUploadRecords()));
    void getDashboardAnalyticsConfig().then(setAnalyticsConfig);
    void getDashboardReminderNotes().then(setDashboardNotes);
    void getDashboardSentimentSeries().then((series) => {
      setSentimentSeries(series);
      setSentimentMonth(series[series.length - 1]?.label ?? "Mar 26");
    });
    void getManagerMetricDefinitions().then(setMetricsLibrary);
    void getSandboxStatus().then((status) => setSandboxActive(status.active));
  }

  useEffect(() => {
    refreshManagerData();
    const handleReset = () => refreshManagerData();
    window.addEventListener(SANDBOX_DATA_RESET_EVENT, handleReset);
    return () => window.removeEventListener(SANDBOX_DATA_RESET_EVENT, handleReset);
  }, []);

  const availablePeriods = useMemo(() => ["all", ...new Set(records.map((record) => record.monthLabel))], [records]);
  const availableClaimTypes = useMemo(() => ["all", ...new Set(claims.map((claim) => claim.lossType))], [claims]);
  const filteredRecords = useMemo(
    () => (periodFilter === "all" ? records : records.filter((record) => record.monthLabel === periodFilter)),
    [periodFilter, records],
  );
  const filteredClaims = useMemo(
    () => (claimTypeFilter === "all" ? claims : claims.filter((claim) => claim.lossType === claimTypeFilter)),
    [claimTypeFilter, claims],
  );
  const filteredSummary = useMemo<UploadAnalyticsSummary>(() => analyzeUploadRecords(filteredRecords), [filteredRecords]);
  const monthlyTrend = useMemo(() => aggregateByMonth(filteredRecords), [filteredRecords]);
  const flaggedClaims = useMemo(
    () => filteredClaims.map((claim) => ({ claim, flag: evaluateClaimFlag(claim) })).filter((entry) => entry.flag),
    [filteredClaims],
  );
  const featuredClaims = useMemo(
    () =>
      filteredClaims
        .filter((claim) => claim.featured)
        .map((claim) => ({
          id: claim.id,
          title: `${claim.lossType.toUpperCase()} handling model`,
          tag: claim.featuredTag || "Featured handling",
          reason: claim.featuredReason || "Manager-selected example.",
          insuredName: claim.insuredName,
          claimNumber: claim.claimNumber,
        })),
    [filteredClaims],
  );
  const openActionPlans = useMemo(
    () => filteredClaims.flatMap((claim) => claim.actionItems.filter((item) => !item.completed).map((item) => ({ claim, item }))),
    [filteredClaims],
  );
  const activeMetrics = useMemo(() => metricsLibrary.filter((metric) => metric.enabled), [metricsLibrary]);
  const controlMetrics = useMemo(
    () => metricsLibrary.filter((metric) => metric.category === activeControlCategory),
    [activeControlCategory, metricsLibrary],
  );
  const sessionIdentity = getWorkspaceSession();
  const comparisonPreview = useMemo(() => buildComparisonPreview(records), [records]);
  const importedReviewers = useMemo(() => summarizeImportedReviewers(records), [records]);
  const teamMembers = useMemo<TeamMemberOption[]>(
    () =>
      importedReviewers.length
        ? importedReviewers.map((reviewer) => ({
            id: reviewer.login,
            name: reviewer.name,
            email: reviewer.email,
            login: reviewer.login,
            reviewCount: reviewer.recordCount,
            monthCount: reviewer.monthCount,
            source: "imported" as const,
          }))
        : demoTeamMembers,
    [importedReviewers],
  );
  const teamAssignments = useMemo(() => {
    const roster = teamMembers.length ? teamMembers : demoTeamMembers;
    return filteredClaims.reduce<Record<string, {
      activeClaims: number;
      openClaims: number;
      pendingClaims: number;
      openActionPlans: number;
      starredClaims: number;
      needsReview: number;
    }>>((accumulator, claim, index) => {
      const owner = roster[index % roster.length];
      if (!accumulator[owner.id]) {
        accumulator[owner.id] = {
          activeClaims: 0,
          openClaims: 0,
          pendingClaims: 0,
          openActionPlans: 0,
          starredClaims: 0,
          needsReview: 0,
        };
      }
      accumulator[owner.id].activeClaims += 1;
      if (claim.status === "open") accumulator[owner.id].openClaims += 1;
      if (claim.status === "pending") accumulator[owner.id].pendingClaims += 1;
      accumulator[owner.id].openActionPlans += claim.actionItems.filter((item) => !item.completed).length;
      if (claim.starred) accumulator[owner.id].starredClaims += 1;
      if (evaluateClaimFlag(claim) || claim.underReview || claim.claimStageOverride === "red") accumulator[owner.id].needsReview += 1;
      return accumulator;
    }, {});
  }, [filteredClaims, teamMembers]);
  const teamMemberStats = useMemo(() => {
    return teamMembers.map((member) => {
      const assignment = teamAssignments[member.id] ?? {
        activeClaims: 0,
        openClaims: 0,
        pendingClaims: 0,
        openActionPlans: 0,
        starredClaims: 0,
        needsReview: 0,
      };
      const preview = member.source === "imported"
        ? buildComparisonPreviewForIdentity(records, member.login)
        : buildSyntheticComparisonPreview(comparisonPreview, member.login);
      const recentPreview = preview.slice(-4);
      const averageHandling = recentPreview.length
        ? Math.round(recentPreview.reduce((sum, entry) => sum + entry.userTimeToPay, 0) / recentPreview.length)
        : 12;
      const averageQuality = recentPreview.length
        ? Math.round(recentPreview.reduce((sum, entry) => sum + entry.userQuality, 0) / recentPreview.length)
        : 88;
      return {
        ...member,
        activeClaims: assignment.activeClaims,
        openClaims: assignment.openClaims,
        pendingClaims: assignment.pendingClaims,
        openActionPlans: assignment.openActionPlans,
        starredClaims: assignment.starredClaims,
        needsReviewClaims: assignment.needsReview,
        averageHandling,
        averageQuality,
      };
    });
  }, [teamAssignments, teamMembers, records, comparisonPreview]);
  const sortedTeamMembers = useMemo(() => {
    const sorted = [...teamMemberStats];
    sorted.sort((left, right) => {
      switch (teamSort) {
        case "quality":
          return right.averageQuality - left.averageQuality;
        case "handling":
          return left.averageHandling - right.averageHandling;
        case "review":
          return right.needsReviewClaims - left.needsReviewClaims;
        case "name":
          return left.name.localeCompare(right.name);
        case "claims":
        default:
          return right.activeClaims - left.activeClaims;
      }
    });
    return sorted;
  }, [teamMemberStats, teamSort]);
  const selectedReviewer = useMemo(
    () => teamMemberStats.find((reviewer) => reviewer.id === selectedReviewerLogin) ?? null,
    [selectedReviewerLogin, teamMemberStats],
  );
  const selectedReviewerPreview = useMemo(
    () => (
      selectedReviewer
        ? selectedReviewer.source === "imported"
          ? buildComparisonPreviewForIdentity(records, selectedReviewer.login)
          : buildSyntheticComparisonPreview(comparisonPreview, selectedReviewer.login)
        : comparisonPreview
    ),
    [comparisonPreview, records, selectedReviewer],
  );
  const managerDashClaims = useMemo(() => {
    if (!selectedReviewer) return filteredClaims;
    const roster = teamMembers.length ? teamMembers : demoTeamMembers;
    return filteredClaims.filter((claim, index) => roster[index % roster.length]?.id === selectedReviewer.id);
  }, [filteredClaims, selectedReviewer, teamMembers]);
  const matchedReviewerCount = useMemo(
    () =>
      records.filter((record) =>
        normalizeManagerIdentity(record.reviewerLogin) === normalizeManagerIdentity(sessionIdentity.loginName)
        || normalizeManagerIdentity(record.reviewerEmail) === normalizeManagerIdentity(sessionIdentity.email)
        || normalizeManagerIdentity(record.reviewerName) === normalizeManagerIdentity(sessionIdentity.displayName),
      ).length,
    [records, sessionIdentity.displayName, sessionIdentity.email, sessionIdentity.loginName],
  );
  const saasFocusSnapshot = useMemo(() => ({
    reminderCount: dashboardNotes.filter((note) => note.audience === "team" || note.audience === "adjuster").length,
    uploadedCommentRows: records.filter((record) => Boolean(record.managerComment || record.customerComment)).length,
    noteReadyClaims: claims.filter((claim) => claim.steps.some((step) => step.items.some((item) => item.checked))).length,
    coachingSignals: hints.length + suggestions.length,
  }), [claims, dashboardNotes, hints.length, records, suggestions.length]);

  useEffect(() => {
    if (selectedReviewerLogin === "team") return;
    if (!teamMembers.some((member) => member.id === selectedReviewerLogin)) {
      setSelectedReviewerLogin("team");
    }
  }, [selectedReviewerLogin, teamMemberStats]);

  useEffect(() => {
    if (dashboardNoteDraft.id || dashboardNoteDraft.audience !== "adjuster") return;
    const targetMember = teamMemberStats.find((member) => member.id === selectedReviewerLogin);
    if (!targetMember) return;
    setDashboardNoteDraft((current) => ({
      ...current,
      targetUserId: targetMember.id,
      targetDisplayName: targetMember.name,
    }));
  }, [dashboardNoteDraft.id, dashboardNoteDraft.audience, selectedReviewerLogin, teamMemberStats]);

  const handlingTimeNow = monthlyTrend.length ? Math.round(monthlyTrend.reduce((sum, point) => sum + point.quality, 0) / monthlyTrend.length / 6) : 12;
  const handlingTimeBefore = handlingTimeNow + 4;
  const timeSavedPerClaim = Math.max(4, handlingTimeBefore - handlingTimeNow);
  const latestTrend = monthlyTrend[monthlyTrend.length - 1];
  const previousTrend = monthlyTrend[monthlyTrend.length - 2];
  const qualityNow = latestTrend?.quality ?? 88;
  const qualityPrev = previousTrend?.quality ?? qualityNow - 2;
  const npsNow = latestTrend?.nps ?? 62;
  const npsPrev = previousTrend?.nps ?? npsNow - 3;
  const currentTabMeta = managerTabs.find((tab) => tab.key === activeTab) ?? managerTabs[0];

  const trendDirections = {
    handling: formatTrendDirection(handlingTimeNow, handlingTimeBefore, true),
    quality: formatTrendDirection(qualityNow, qualityPrev),
    nps: formatTrendDirection(npsNow, npsPrev),
  };

  const insightMap: Record<InsightKey, { title: string; items: ThemeFrequency[]; tone: "positive" | "negative" }> = {
    issues: { title: "Top issues in low-quality claims", items: filteredSummary.topIssues, tone: "negative" },
    strengths: { title: "Top strengths in high-quality claims", items: filteredSummary.topStrengths, tone: "positive" },
    detractors: { title: "Top detractor themes", items: filteredSummary.topDetractorThemes, tone: "negative" },
    promoters: { title: "Top promoter themes", items: filteredSummary.topPromoterThemes, tone: "positive" },
  };
  const selectedInsightDetail = insightMap[selectedInsight];
  const activeHint = hints.find((hint) => hint.lossType === activeHintLossType && hint.stepKey === activeHintStepKey);
  const activeHintStep = checklistBlueprint.find((step) => step.key === activeHintStepKey);
  const activeSentimentEntry = sentimentSeries.find((entry) => entry.label === sentimentMonth);
  const publishedDashboardNotes = dashboardNotes.filter((note) => note.id !== "customer-voice-note");
  const teamDashboardNotes = publishedDashboardNotes.filter((note) => note.audience === "team");
  const adjusterDashboardNotes = publishedDashboardNotes.filter((note) => note.audience === "adjuster");
  const selectedManagerDashNotes = publishedDashboardNotes.filter((note) =>
    note.audience === "team" || (selectedReviewer ? note.targetUserId === selectedReviewer.id : false),
  );
  const selectedManagerStarredClaims = managerDashClaims.filter((claim) => claim.starred).slice(0, 5);
  const selectedManagerNeedsReviewClaims = managerDashClaims.filter((claim) => evaluateClaimFlag(claim)).slice(0, 5);
  const selectedManagerOpenActions = managerDashClaims.flatMap((claim) =>
    claim.actionItems.filter((item) => !item.completed).map((item) => ({ claim, item })),
  ).slice(0, 6);
  const selectedManagerOpenClaimCount = managerDashClaims.filter((claim) => claim.status === "open").length;
  const selectedManagerPendingClaimCount = managerDashClaims.filter((claim) => claim.status === "pending").length;
  const selectedManagerActionPlanCount = managerDashClaims.reduce(
    (sum, claim) => sum + claim.actionItems.filter((item) => !item.completed).length,
    0,
  );
  const focusPreviewWindow = selectedReviewerPreview.slice(-4);
  const focusHandling = focusPreviewWindow.length
    ? Math.round(focusPreviewWindow.reduce((sum, entry) => sum + entry.userTimeToPay, 0) / focusPreviewWindow.length)
    : handlingTimeNow;
  const focusQuality = focusPreviewWindow.length
    ? Math.round(focusPreviewWindow.reduce((sum, entry) => sum + entry.userQuality, 0) / focusPreviewWindow.length)
    : qualityNow;

  function togglePanel(panelKey: keyof typeof collapsedPanels) {
    setCollapsedPanels((current) => ({ ...current, [panelKey]: !current[panelKey] }));
  }

  function logActivity(title: string, detail: string) {
    setActivityLog((current) => [{ id: `activity-${Date.now()}`, title, detail, createdAt: new Date().toLocaleString() }, ...current]);
  }

  async function handleThresholdChange(metric: Exclude<keyof ManagerThresholds, "palette">, field: "green" | "yellow" | "target", value: number) {
    if (!thresholds) return;
    const next = { ...thresholds, [metric]: { ...thresholds[metric], [field]: value } };
    setThresholds(next);
    await updateThresholds(next);
    setSaveMessage("Manager thresholds saved.");
    logActivity("Threshold updated", `${metric} ${field} changed to ${value}.`);
  }

  async function handleHintWizardSave() {
    const updated = await upsertManagerHint(activeHintLossType, activeHintStepKey, activeHint?.body ?? "");
    setHints([...updated]);
    setSaveMessage("Manager hint updated for the claim step wizard.");
    logActivity("Manager hint updated", `${activeHintLossType} ${activeHintStepKey} guidance was edited.`);
  }

  async function handleManagerSuggestionSave() {
    if (!activeHintStep) return;
    let nextSuggestions = suggestions;
    for (const item of activeHintStep.items) {
      const body =
        suggestions.find(
          (suggestion) =>
            suggestion.lossType === activeHintLossType &&
            suggestion.stepKey === activeHintStepKey &&
            suggestion.checklistItemKey === item.key,
        )?.body ?? "";
      nextSuggestions = await upsertManagerSuggestion(activeHintLossType, activeHintStepKey, item.key, body);
    }
    setSuggestions([...nextSuggestions]);
    setSaveMessage("Manager suggestions updated for this claim type and step.");
    logActivity("Manager suggestions updated", `${activeHintLossType} ${activeHintStepKey} suggestion macros were edited.`);
  }

  async function handleUpload(file: File) {
    const parsed = await parseWorkbookFile(file);
    setRecords(await updateManagerUploadRecords(parsed));
    setSaveMessage(`Processed ${parsed.length} records from ${file.name}. User versus team will now map from uploaded reviewer identity fields.`);
    logActivity("Monthly data uploaded", `${file.name} processed with ${parsed.length} records and login-ready reviewer fields.`);
  }

  async function loadSandboxMode() {
    const status = await enableSandboxMode();
    setSandboxActive(status.active);
    setSaveMessage(`Sandbox mode loaded with ${status.claimCount} seeded claims and ${status.uploadRecordCount} analytics records.`);
    logActivity("Sandbox mode loaded", "Dashboard, claims, and manager analytics switched to safe demo data.");
  }

  async function leaveSandboxMode() {
    const status = await disableSandboxMode();
    setSandboxActive(status.active);
    setSaveMessage(`Sandbox mode turned off. Returned to the default ${status.claimCount}-claim starter set.`);
    logActivity("Sandbox mode turned off", "Sandbox seed removed and the default starter workspace was restored.");
  }

  async function handleWidgetConfigChange(widgetId: string, field: "enabled" | "chartType", value: boolean | DashboardWidgetChartType) {
    if (!analyticsConfig) return;
    const next = {
      ...analyticsConfig,
      widgets: analyticsConfig.widgets.map((widget) => (widget.id === widgetId ? { ...widget, [field]: value } : widget)),
    };
    setAnalyticsConfig(next);
    await updateDashboardAnalyticsConfig(next);
    setSaveMessage("Dashboard graphics settings saved.");
    logActivity("Dashboard widget updated", `${widgetId} ${field} changed.`);
  }

  async function handleAddDashboardNote() {
    if (!dashboardNoteDraft.title.trim() || !dashboardNoteDraft.body.trim()) return;
    const isAdjusterNote = dashboardNoteDraft.audience === "adjuster" && dashboardNoteDraft.targetUserId !== "team";
    const targetMember = teamMemberStats.find((member) => member.id === dashboardNoteDraft.targetUserId);
    const nextNote: DashboardReminderNote = {
      id: dashboardNoteDraft.id || `dashboard-note-${Date.now()}`,
      cadence: dashboardNoteDraft.cadence,
      title: dashboardNoteDraft.title.trim(),
      body: dashboardNoteDraft.body.trim(),
      audience: isAdjusterNote ? "adjuster" : "team",
      targetUserId: isAdjusterNote ? dashboardNoteDraft.targetUserId : undefined,
      targetDisplayName: isAdjusterNote ? (targetMember?.name ?? dashboardNoteDraft.targetDisplayName) : undefined,
      updatedAt: new Date().toISOString(),
    };
    const next = dashboardNoteDraft.id
      ? dashboardNotes.map((note) => (note.id === dashboardNoteDraft.id ? nextNote : note))
      : [nextNote, ...dashboardNotes];
    setDashboardNotes(next);
    await updateDashboardReminderNotes(next);
    setDashboardNoteDraft({
      id: "",
      cadence: "weekly",
      audience: "team",
      targetUserId: "team",
      targetDisplayName: "Whole team",
      title: "",
      body: "",
    });
    setSaveMessage(
      dashboardNoteDraft.id
        ? (isAdjusterNote ? "Adjuster note updated." : "Team reminder updated.")
        : (isAdjusterNote ? "Adjuster note published to the dashboard." : "Team reminder published to the dashboard."),
    );
    logActivity(
      dashboardNoteDraft.id ? "Dashboard reminder updated" : "Dashboard reminder published",
      dashboardNoteDraft.id
        ? (isAdjusterNote ? "A manager note was updated for one adjuster." : "A team reminder was updated for the handler dashboard.")
        : (isAdjusterNote ? "A new adjuster-specific note was published to the dashboard." : "A new weekly or monthly team reminder was published to the dashboard."),
    );
  }

  function editDashboardNote(note: DashboardReminderNote) {
    setDashboardNoteDraft({
      id: note.id,
      cadence: note.cadence,
      audience: note.audience === "adjuster" ? "adjuster" : "team",
      targetUserId: note.targetUserId ?? "team",
      targetDisplayName: note.targetDisplayName ?? "Whole team",
      title: note.title,
      body: note.body,
    });
  }

  function clearDashboardNoteDraft() {
    setDashboardNoteDraft({
      id: "",
      cadence: "weekly",
      audience: "team",
      targetUserId: "team",
      targetDisplayName: "Whole team",
      title: "",
      body: "",
    });
  }

  async function handleCustomerVoiceNoteSave(body: string) {
    const existing = dashboardNotes.find((note) => note.id === "customer-voice-note");
    const nextNote: DashboardReminderNote = {
      id: "customer-voice-note",
      cadence: "monthly",
      title: "Customer voice guidance",
      body: body.trim(),
      audience: "system",
      updatedAt: new Date().toISOString(),
    };
    const next = existing
      ? dashboardNotes.map((note) => (note.id === existing.id ? nextNote : note))
      : [nextNote, ...dashboardNotes];
    setDashboardNotes(next);
    await updateDashboardReminderNotes(next);
    setSaveMessage("Customer voice note saved to the dashboard.");
    logActivity("Customer voice note updated", "Manager guidance for the customer voice panel was updated.");
  }

  async function handleSentimentPulse(kind: "promoter" | "detractor", delta: 1 | -1) {
    const next = sentimentSeries.map((entry) =>
      entry.label === sentimentMonth
        ? {
            ...entry,
            promoters: kind === "promoter" ? Math.max(0, entry.promoters + delta) : entry.promoters,
            detractors: kind === "detractor" ? Math.max(0, entry.detractors + delta) : entry.detractors,
          }
        : entry,
    );
    setSentimentSeries(next);
    await updateDashboardSentimentSeries(next);
    setSaveMessage(`Updated ${kind} pulse for ${sentimentMonth}.`);
    logActivity("Sentiment pulse updated", `${kind} pulse adjusted for ${sentimentMonth}.`);
  }

  async function handleSentimentBurst(kind: "promoter" | "detractor", amount: 1 | 3) {
    if (!sentimentSeries.length) return;
    if (amount === 1) {
      await handleSentimentPulse(kind, 1);
      return;
    }

    const next = sentimentSeries.map((entry) =>
      entry.label === sentimentMonth
        ? {
            ...entry,
            promoters: kind === "promoter" ? Math.max(0, entry.promoters + amount) : entry.promoters,
            detractors: kind === "detractor" ? Math.max(0, entry.detractors + amount) : entry.detractors,
          }
        : entry,
    );
    setSentimentSeries(next);
    await updateDashboardSentimentSeries(next);
    setSaveMessage(`Updated ${kind} pulse for ${sentimentMonth}.`);
    logActivity("Sentiment pulse updated", `${kind} pulse increased by ${amount} for ${sentimentMonth}.`);
  }

  async function handleMetricChange(metricId: string, field: keyof ManagerMetricDefinition, value: string | number | boolean) {
    const next = metricsLibrary.map((metric) => (metric.id === metricId ? { ...metric, [field]: value } : metric));
    setMetricsLibrary(next);
    await updateManagerMetricDefinitions(next);
    setSaveMessage("Metric library updated.");
    logActivity("Metric updated", `${metricId} ${String(field)} changed.`);
  }

  async function handleAddMetric() {
    if (!metricDraft.label.trim()) return;
    const nextMetric: ManagerMetricDefinition = {
      id: `metric-${Date.now()}`,
      label: metricDraft.label.trim(),
      category: metricDraft.category,
      description: metricDraft.description.trim() || "Manager-defined metric for future dashboard and coaching use.",
      target: Number(metricDraft.target) || 0,
      green: Number(metricDraft.green) || 0,
      yellow: Number(metricDraft.yellow) || 0,
      source: "manager",
      enabled: true,
    };
    const next = [nextMetric, ...metricsLibrary];
    setMetricsLibrary(next);
    await updateManagerMetricDefinitions(next);
    setMetricDraft({ label: "", category: "workflow", description: "", target: "0", green: "0", yellow: "0" });
    setSaveMessage("New manager metric added.");
    logActivity("Metric added", `${nextMetric.label} added to the metric library.`);
  }

  async function handleRemoveMetric(metricId: string) {
    const next = metricsLibrary.filter((metric) => metric.id !== metricId);
    setMetricsLibrary(next);
    await updateManagerMetricDefinitions(next);
    setSaveMessage("Metric removed.");
    logActivity("Metric removed", `${metricId} removed from the metric library.`);
  }

  async function handleClaimStageOverride(claimId: string, tone: "green" | "yellow" | "red") {
    const updated = await updateClaimStageOverride(claimId, tone);
    if (!updated) return;
    setClaims((current) => current.map((claim) => (claim.id === updated.id ? updated : claim)));
    setSaveMessage(`Claim stage set to ${getClaimStageToneLabel(tone)}.`);
    logActivity("Claim stage override updated", `${updated.insuredName} marked ${getClaimStageToneLabel(tone)}.`);
  }

  function addComment() {
    if (!commentDraft.trim()) return;
    const next = {
      id: `comment-${Date.now()}`,
      target: selectedInsightDetail.title,
      body: commentDraft.trim(),
      createdAt: new Date().toLocaleString(),
    };
    setComments((current) => [next, ...current]);
    setCommentDraft("");
    logActivity("Manager comment added", next.body);
  }

  function addTask() {
    if (!taskDraft.title.trim()) return;
    const next = {
      id: `task-${Date.now()}`,
      title: taskDraft.title.trim(),
      owner: taskDraft.owner || "Manager",
      dueDate: taskDraft.dueDate || "TBD",
      completed: false,
    };
    setTasks((current) => [next, ...current]);
    setTaskDraft({ title: "", owner: "", dueDate: "" });
    logActivity("Task created", `${next.title} assigned to ${next.owner}.`);
  }

  function toggleTask(taskId: string) {
    const target = tasks.find((entry) => entry.id === taskId);
    setTasks((current) => current.map((entry) => (entry.id === taskId ? { ...entry, completed: !entry.completed } : entry)));
    if (target) {
      logActivity(target.completed ? "Task reopened" : "Task completed", target.title);
    }
  }

  function renderOverview() {
    const overviewComparison = selectedReviewerPreview.slice(-4);
    const focusHandling = overviewComparison.length
      ? Math.round(overviewComparison.reduce((sum, entry) => sum + entry.userTimeToPay, 0) / overviewComparison.length)
      : handlingTimeNow;
    const focusQuality = overviewComparison.length
      ? Math.round(overviewComparison.reduce((sum, entry) => sum + entry.userQuality, 0) / overviewComparison.length)
      : qualityNow;
    return (
      <div className="page-grid">
        <ToolPanel
          title="Adjuster Overview"
          subtitle="This is the manager’s team selector. Keep Dashboard adjuster-facing, then come here to sort, compare, and coach by rep."
          collapsed={collapsedPanels.teamWizard}
          onToggle={() => togglePanel("teamWizard")}
        >
          <div className="manager-team-wizard">
            <div className="manager-team-wizard-main">
              <div className="manager-team-step-row">
                <div className="manager-team-step-card">
                  <span>View</span>
                  <strong>Set scope</strong>
                  <div className="manager-chip-row" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className={`manager-chip manager-chip-button ${selectedReviewerLogin === "team" ? "active" : ""}`}
                      onClick={() => setSelectedReviewerLogin("team")}
                    >
                      Whole team
                    </button>
                    <span className="manager-chip">Adjuster focus</span>
                  </div>
                </div>
                <div className="manager-team-step-card">
                  <span>Sort</span>
                  <strong>Rank adjusters</strong>
                  <div className="muted" style={{ marginTop: 8 }}>
                    Imported reviewer identities are used first. Until real login sync is added, demo adjusters keep the roster usable.
                  </div>
                  <div className="manager-chip-row" style={{ marginTop: 10 }}>
                    {[
                      { key: "claims", label: "Claims" },
                      { key: "quality", label: "Quality" },
                      { key: "handling", label: "Handling" },
                      { key: "review", label: "Needs review" },
                      { key: "name", label: "Name" },
                    ].map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        className={`manager-chip manager-chip-button ${teamSort === option.key ? "active" : ""}`}
                        onClick={() => setTeamSort(option.key as TeamSortKey)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="manager-team-roster">
                {sortedTeamMembers.map((member) => {
                  return (
                    <button
                      key={member.id}
                      type="button"
                      className={`manager-team-card ${selectedReviewerLogin === member.id ? "active" : ""}`}
                      onClick={() => setSelectedReviewerLogin(member.id)}
                    >
                      <div className="prominent-row">
                        <strong>{member.name}</strong>
                        <span className={`metric-pill metric-pill-${member.source === "imported" ? "green" : "blue"}`}>
                          {member.source === "imported" ? "matched data" : "demo"}
                        </span>
                      </div>
                      <div className="muted" style={{ marginTop: 6 }}>{member.login}</div>
                      <div className="manager-team-metrics">
                        <span>{member.reviewCount} reviews</span>
                        <span>{member.monthCount} months</span>
                        <span>{member.activeClaims} claims</span>
                        <span>{member.averageQuality} quality</span>
                        <span>{member.averageHandling} days</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="manager-team-wizard-side">
              <div className="history-row">
                <strong>{selectedReviewer ? selectedReviewer.name : "Whole team"}</strong>
                <div className="muted" style={{ marginTop: 6 }}>
                  {selectedReviewer
                    ? `${selectedReviewer.source === "imported" ? "Matched uploaded reviewer" : "Demo adjuster"} view with current benchmark context.`
                    : "Use team view for the operating picture, then drop into one adjuster to coach or compare."}
                </div>
              </div>
              <div className="manager-overview-mini-grid manager-overview-mini-grid-tight">
                <StatCard
                  label={selectedReviewer ? "Active claims" : "Team claims"}
                  value={selectedReviewer ? selectedReviewer.activeClaims : filteredClaims.length}
                  foot={selectedReviewer ? "Current workspace allocation" : "Current claim pool"}
                />
                <StatCard
                  label={selectedReviewer ? "Focused handling" : "Team handling"}
                  value={`${focusHandling} days`}
                  foot="Current benchmark window"
                />
                <StatCard
                  label={selectedReviewer ? "Focused quality" : "Team quality"}
                  value={`${focusQuality}`}
                  foot="Current benchmark window"
                />
              </div>
              <div className="card manager-identity-card">
                <strong>Login readiness</strong>
                <div className="muted" style={{ marginTop: 8 }}>
                  Current session: {sessionIdentity.displayName} | {sessionIdentity.role}. This manager workspace is already separated from the adjuster dashboard and ready for later Okta or carrier-directory mapping.
                </div>
                <div className="manager-team-metrics" style={{ marginTop: 12 }}>
                  <span>{sessionIdentity.identityProvider}</span>
                  <span>{sessionIdentity.authMode}</span>
                  <span>{matchedReviewerCount} uploaded rows matched</span>
                </div>
              </div>
              <div className="card manager-identity-card">
                <strong>SaaS collaboration focus</strong>
                <div className="muted" style={{ marginTop: 8 }}>
                  This manager dashboard should scale to one manager overseeing a tree of adjusters, shaping team behavior through data, reminders, hints, and faster file-note generation rather than paper workflows.
                </div>
                <div className="manager-team-metrics" style={{ marginTop: 12 }}>
                  <span>{saasFocusSnapshot.reminderCount} live reminders</span>
                  <span>{saasFocusSnapshot.coachingSignals} coaching signals</span>
                  <span>{saasFocusSnapshot.noteReadyClaims} note-ready claims</span>
                  <span>{saasFocusSnapshot.uploadedCommentRows} uploaded comment rows</span>
                </div>
                <div className="muted" style={{ marginTop: 10, lineHeight: 1.45 }}>
                  Collaboration loop: manager uploads quality and NPS data, publishes coaching, adjusters work the checklist, then the system assembles cleaner file notes step-by-step.
                </div>
              </div>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          title="Executive Summary"
          subtitle="Primary operating metrics stay visible first so managers can scan health before drilling in."
          collapsed={collapsedPanels.executiveSummary}
          onToggle={() => togglePanel("executiveSummary")}
        >
          <div className="manager-overview-toolbar">
            <div className="history-row">
              Team view stays primary here. The Team Wizard above controls whether these metrics show the broader team or one selected adjuster.
            </div>
          </div>
          <div className="manager-kpi-grid">
            <StatCard label="Avg handling time" value={`${handlingTimeNow} days`} foot={`Pre-system: ${handlingTimeBefore} days | ${trendDirections.handling.text} change`} />
            <StatCard label="Time saved / claim" value={`${timeSavedPerClaim} days`} foot="Driven by guided workflow completion and reusable note output." />
            <StatCard label="Quality trend" value={`${qualityNow}`} foot={`Direction ${trendDirections.quality.text} vs prior period`} />
            <StatCard label="NPS trend" value={`${npsNow}`} foot={`Direction ${trendDirections.nps.text} vs prior period`} />
            <StatCard label="Open action plans" value={openActionPlans.length} foot="Outstanding manager or handler follow-up items." />
            <StatCard label="Flagged claims" value={flaggedClaims.length} foot="Claims surfaced by policy inception and date-of-loss logic." />
          </div>
          <div className="manager-overview-mini-grid" style={{ marginTop: 12 }}>
            <StatCard
              label={selectedReviewer ? "Selected adjuster" : "Team focus"}
              value={selectedReviewer ? selectedReviewer.name : "Whole team"}
              foot={selectedReviewer ? `${selectedReviewer.reviewCount} reviews across ${selectedReviewer.monthCount} months` : "All imported reviewers in current filters"}
            />
            <StatCard label="Focused handling" value={`${focusHandling} days`} foot="Current selection vs current data window" />
            <StatCard label="Focused quality" value={`${focusQuality}`} foot="Matches the selected adjuster or team focus" />
          </div>
        </ToolPanel>

        <div className="page-grid two-col manager-command-grid">
          <ToolPanel
            title="Claims Needing Review"
            subtitle="Supportive triage language reduces alarm while still making urgency obvious."
            collapsed={collapsedPanels.flaggedClaims}
            onToggle={() => togglePanel("flaggedClaims")}
          >
            <div className="manager-flag-list">
              {flaggedClaims.length ? (
                flaggedClaims.map(({ claim, flag }) => {
                  const supportive = getSupportiveFlagLabel(flag?.level);
                  return (
                    <button key={claim.id} type="button" className={`manager-flag-card ${supportive.tone}`} onClick={() => navigate("/claims")}>
                      <div className="manager-flag-head">
                        <strong>{claim.insuredName}</strong>
                        <span className={`risk-badge ${supportive.tone}`}>{supportive.label}</span>
                      </div>
                      <div className="muted">{claim.claimNumber} | {claim.lossType.toUpperCase()}</div>
                      <p>{flag?.reason}</p>
                      <div className="manager-inline-actions">
                        <span>Open read-only review</span>
                        <span>Refine manager hint</span>
                      </div>
                      <div className="manager-inline-actions" onClick={(event) => event.stopPropagation()}>
                        <button type="button" className="ghost-button" onClick={() => void handleClaimStageOverride(claim.id, "green")}>Mark Green</button>
                        <button type="button" className="ghost-button" onClick={() => void handleClaimStageOverride(claim.id, "yellow")}>Mark Yellow</button>
                        <button type="button" className="ghost-button" onClick={() => void handleClaimStageOverride(claim.id, "red")}>Mark Red</button>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="history-row">No flagged claims in the current filter. This is a good time to coach from positive examples.</div>
              )}
            </div>
          </ToolPanel>

          <ToolPanel
            title="Claim Stage Overrides"
            subtitle="Managers can explicitly set any claim to green, yellow, or red when the workflow needs a human override."
            collapsed={collapsedPanels.quickActions}
            onToggle={() => togglePanel("quickActions")}
          >
            <div className="list">
              {filteredClaims.slice(0, 8).map((claim) => (
                (() => {
                  const stageTone = thresholds ? getManagerClaimStage(claim, thresholds) : "green";
                  return (
                <div key={claim.id} className="history-row">
                  <div className="prominent-row">
                    <strong>{claim.insuredName}</strong>
                    <span className={`risk-badge ${stageTone}`}>
                      {getClaimStageToneLabel(stageTone)}
                    </span>
                  </div>
                  <div className="muted" style={{ marginTop: 6 }}>
                    {claim.claimNumber} | {claim.lossType.toUpperCase()}
                  </div>
                  <div className="manager-inline-actions" style={{ marginTop: 10 }}>
                    <button type="button" className="ghost-button" onClick={() => void handleClaimStageOverride(claim.id, "green")}>Green</button>
                    <button type="button" className="ghost-button" onClick={() => void handleClaimStageOverride(claim.id, "yellow")}>Yellow</button>
                    <button type="button" className="ghost-button" onClick={() => void handleClaimStageOverride(claim.id, "red")}>Red</button>
                  </div>
                </div>
                  );
                })()
              ))}
            </div>
          </ToolPanel>

          <ToolPanel
            title="Manager Notes"
            subtitle="Post a team reminder or target one adjuster directly. These notes feed the adjuster dashboard without giving managers direct claim-edit power."
            collapsed={collapsedPanels.dashboardNotes}
            onToggle={() => togglePanel("dashboardNotes")}
          >
            <div className="form-grid">
              <label>
                Cadence
                <select
                  value={dashboardNoteDraft.cadence}
                  onChange={(event) =>
                    setDashboardNoteDraft((current) => ({
                      ...current,
                      cadence: event.target.value as "weekly" | "monthly",
                    }))
                  }
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </label>
              <label>
                Audience
                <select
                  value={dashboardNoteDraft.audience}
                  onChange={(event) => {
                    const nextAudience = event.target.value as "team" | "adjuster";
                    setDashboardNoteDraft((current) => ({
                      ...current,
                      audience: nextAudience,
                      targetUserId: nextAudience === "adjuster" ? (selectedReviewer?.id ?? teamMemberStats[0]?.id ?? "team") : "team",
                      targetDisplayName: nextAudience === "adjuster" ? (selectedReviewer?.name ?? teamMemberStats[0]?.name ?? "") : "Whole team",
                    }));
                  }}
                >
                  <option value="team">Whole team</option>
                  <option value="adjuster">Specific adjuster</option>
                </select>
              </label>
              {dashboardNoteDraft.audience === "adjuster" ? (
                <label>
                  Adjuster
                  <select
                    value={dashboardNoteDraft.targetUserId}
                    onChange={(event) => {
                      const nextTarget = teamMemberStats.find((member) => member.id === event.target.value);
                      setDashboardNoteDraft((current) => ({
                        ...current,
                        targetUserId: event.target.value,
                        targetDisplayName: nextTarget?.name ?? current.targetDisplayName,
                      }));
                    }}
                  >
                    {teamMemberStats.map((member) => (
                      <option key={member.id} value={member.id}>{member.name}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label>
                Heading
                <input
                  value={dashboardNoteDraft.title}
                  onChange={(event) => setDashboardNoteDraft((current) => ({ ...current, title: event.target.value }))}
                  placeholder="Example: This week’s focus"
                />
              </label>
              <label className="full-span">
                Message to reps
                <textarea
                  rows={4}
                  value={dashboardNoteDraft.body}
                  onChange={(event) => setDashboardNoteDraft((current) => ({ ...current, body: event.target.value }))}
                  placeholder={dashboardNoteDraft.audience === "adjuster" ? "Write the coaching note this one adjuster should see on the dashboard." : "Write the message you want every claims rep to see on the dashboard."}
                />
              </label>
            </div>
            <div className="manager-inline-actions" style={{ marginTop: 14 }}>
              <button type="button" className="primary-button" onClick={() => void handleAddDashboardNote()}>
                {dashboardNoteDraft.id ? "Update note" : "Publish note"}
              </button>
              {dashboardNoteDraft.id ? (
                <button type="button" className="ghost-button" onClick={clearDashboardNoteDraft}>
                  Clear edit
                </button>
              ) : null}
            </div>
            <div className="page-grid two-col" style={{ marginTop: 14 }}>
              <div className="list">
                <div className="muted" style={{ marginBottom: 8 }}>Team reminders</div>
                {teamDashboardNotes.length ? (
                  teamDashboardNotes.map((note) => (
                    <div key={note.id} className="history-row">
                      <div className="prominent-row">
                        <strong>{note.title}</strong>
                        <span className={`metric-pill metric-pill-${note.cadence === "weekly" ? "yellow" : "blue"}`}>
                          {note.cadence}
                        </span>
                      </div>
                      <div style={{ marginTop: 8 }}>{note.body}</div>
                      <div className="manager-inline-actions" style={{ marginTop: 12 }}>
                        <button type="button" className="ghost-button" onClick={() => editDashboardNote(note)}>
                          Edit
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="history-row">No team reminder is published yet. Add one here and it will appear on the dashboard.</div>
                )}
              </div>
              <div className="list">
                <div className="muted" style={{ marginBottom: 8 }}>Adjuster notes</div>
                {adjusterDashboardNotes.length ? (
                  adjusterDashboardNotes.map((note) => (
                    <div key={note.id} className="history-row">
                      <div className="prominent-row">
                        <strong>{note.title}</strong>
                        <span className={`metric-pill metric-pill-${note.cadence === "weekly" ? "yellow" : "blue"}`}>
                          {note.cadence}
                        </span>
                      </div>
                      <div className="muted" style={{ marginTop: 6 }}>{note.targetDisplayName ?? "Specific adjuster"}</div>
                      <div style={{ marginTop: 8 }}>{note.body}</div>
                      <div className="manager-inline-actions" style={{ marginTop: 12 }}>
                        <button type="button" className="ghost-button" onClick={() => editDashboardNote(note)}>
                          Edit
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="history-row">No adjuster-specific notes are published yet.</div>
                )}
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            title="AI Actions"
            subtitle="Keep the most valuable next moves close to the overview without turning the page into a wall of controls."
            collapsed={collapsedPanels.drilldown}
            onToggle={() => togglePanel("drilldown")}
          >
            <div className="manager-quick-grid manager-quick-grid-compact">
              <button type="button" className="manager-quick-card" onClick={() => setActiveTab("analytics")}>
                <strong>Review uploads</strong>
                <span>Check the latest Excel intake and refresh the source data behind the dashboard.</span>
              </button>
              <button type="button" className="manager-quick-card" onClick={() => setActiveTab("analytics")}>
                <strong>Run insights</strong>
                <span>Turn uploaded quality and NPS comments into themes, clouds, and coaching signals.</span>
              </button>
              <button type="button" className="manager-quick-card" onClick={() => setActiveTab("hints")}>
                <strong>Update hints</strong>
                <span>Refine the claim-type guidance that appears above step notes for adjusters.</span>
              </button>
            </div>
          </ToolPanel>
        </div>
      </div>
    );
  }

  function renderManagerDashboard() {
    const dashboardFocusHandling = focusPreviewWindow.length
      ? Math.round(focusPreviewWindow.reduce((sum, entry) => sum + entry.userTimeToPay, 0) / focusPreviewWindow.length)
      : handlingTimeNow;
    const dashboardFocusQuality = focusPreviewWindow.length
      ? Math.round(focusPreviewWindow.reduce((sum, entry) => sum + entry.userQuality, 0) / focusPreviewWindow.length)
      : qualityNow;

    return (
      <div className="page-grid">
        <ToolPanel
          title="Adjuster Sort"
          subtitle="Switch between adjusters quickly, then review each person’s open claims, pending files, and action-plan load from one manager-facing dashboard."
          collapsed={collapsedPanels.teamWizard}
          onToggle={() => togglePanel("teamWizard")}
        >
          <div className="manager-team-wizard">
            <div className="manager-team-wizard-main">
              <div className="manager-team-focus-toolbar">
                <label className="manager-team-focus-field">
                  <span>Adjuster view</span>
                  <select value={selectedReviewerLogin} onChange={(event) => setSelectedReviewerLogin(event.target.value)}>
                    <option value="team">Whole team</option>
                    {sortedTeamMembers.map((member) => (
                      <option key={member.id} value={member.id}>{member.name}</option>
                    ))}
                  </select>
                </label>
                <label className="manager-team-focus-field">
                  <span>Sort roster by</span>
                  <select value={teamSort} onChange={(event) => setTeamSort(event.target.value as TeamSortKey)}>
                    <option value="claims">Most claims</option>
                    <option value="review">Needs review</option>
                    <option value="handling">Fastest handling</option>
                    <option value="quality">Highest quality</option>
                    <option value="name">Name</option>
                  </select>
                </label>
                <div className="manager-team-focus-actions">
                  <button
                    type="button"
                    className={`manager-chip manager-chip-button ${selectedReviewerLogin === "team" ? "active" : ""}`}
                    onClick={() => setSelectedReviewerLogin("team")}
                  >
                    Whole team
                  </button>
                </div>
              </div>
              <div className="manager-team-priority-strip">
                {sortedTeamMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`manager-team-priority-pill ${selectedReviewerLogin === member.id ? "active" : ""}`}
                    onClick={() => setSelectedReviewerLogin(member.id)}
                  >
                    <strong>{member.name}</strong>
                    <span>{member.openClaims} open</span>
                    <span>{member.pendingClaims} pending</span>
                    <span>{member.openActionPlans} plans</span>
                  </button>
                ))}
              </div>
              <div className="manager-team-roster">
                {sortedTeamMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`manager-team-card ${selectedReviewerLogin === member.id ? "active" : ""}`}
                    onClick={() => setSelectedReviewerLogin(member.id)}
                  >
                    <div className="prominent-row">
                      <strong>{member.name}</strong>
                      <span className={`metric-pill metric-pill-${member.source === "imported" ? "green" : "blue"}`}>
                        {member.source === "imported" ? "matched data" : "demo"}
                      </span>
                    </div>
                    <div className="manager-team-card-lead">
                      <div>
                        <span className="manager-team-card-number">{member.openClaims}</span>
                        <span className="manager-team-card-label">Open</span>
                      </div>
                      <div>
                        <span className="manager-team-card-number">{member.pendingClaims}</span>
                        <span className="manager-team-card-label">Pending</span>
                      </div>
                      <div>
                        <span className="manager-team-card-number">{member.openActionPlans}</span>
                        <span className="manager-team-card-label">Action plans</span>
                      </div>
                    </div>
                    <div className="manager-team-metrics">
                      <span>{member.activeClaims} total claims</span>
                      <span>{member.needsReviewClaims} review</span>
                      <span>{member.starredClaims} starred</span>
                      <span>{member.averageQuality} quality</span>
                      <span>{member.averageHandling} days</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="manager-team-wizard-side">
              <div className="history-row">
                <strong>{selectedReviewer ? selectedReviewer.name : "Whole team"}</strong>
                <div className="muted" style={{ marginTop: 6 }}>
                  {selectedReviewer
                    ? "Manager view of this adjuster’s claim load, reminders, and support signals."
                    : "Manager view of the full team, using the same operating data shown to reps."}
                </div>
              </div>
              <div className="manager-overview-mini-grid manager-overview-mini-grid-tight">
                <StatCard
                  label="Open claims"
                  value={selectedManagerOpenClaimCount}
                  foot="Currently open in this scope"
                />
                <StatCard
                  label="Pending claims"
                  value={selectedManagerPendingClaimCount}
                  foot="Waiting on next movement"
                />
                <StatCard
                  label="Action plans"
                  value={selectedManagerActionPlanCount}
                  foot="Incomplete follow-up items"
                />
              </div>
              <div className="manager-team-snapshot-row">
                <span className="manager-chip">{selectedReviewer ? selectedReviewer.name : "Whole team"}</span>
                <span className="manager-chip">{selectedManagerOpenClaimCount} open</span>
                <span className="manager-chip">{selectedManagerPendingClaimCount} pending</span>
                <span className="manager-chip">{selectedManagerActionPlanCount} plans</span>
                <span className="manager-chip">{selectedManagerStarredClaims.length} starred</span>
                <span className="manager-chip">{selectedManagerNeedsReviewClaims.length} needs review</span>
                <span className="manager-chip">{selectedManagerOpenActions.length} next up</span>
              </div>
            </div>
          </div>
        </ToolPanel>

        <div className="page-grid two-col manager-command-grid">
          <ToolPanel
            title="Manager Snapshot"
            subtitle="Team or adjuster dashboard summary using the same core signals as the rep view."
            collapsed={collapsedPanels.executiveSummary}
            onToggle={() => togglePanel("executiveSummary")}
          >
            <div className="manager-kpi-grid">
              <StatCard label="Active claims" value={managerDashClaims.length} foot="Visible in current manager scope" />
              <StatCard label="Needs review" value={selectedManagerNeedsReviewClaims.length} foot="Claims with current support signals" />
              <StatCard label="Starred" value={selectedManagerStarredClaims.length} foot="High-priority quick return files" />
              <StatCard label="Open action items" value={selectedManagerOpenActions.length} foot="Outstanding work from current scope" />
              <StatCard label="Handling" value={`${dashboardFocusHandling} days`} foot="Current selected benchmark window" />
              <StatCard label="Quality" value={`${dashboardFocusQuality}`} foot="Current selected benchmark window" />
            </div>
          </ToolPanel>

          <ToolPanel
            title="Manager Notes Feed"
            subtitle="Team reminders and adjuster-specific notes that feed the adjuster dashboard."
            collapsed={collapsedPanels.dashboardNotes}
            onToggle={() => togglePanel("dashboardNotes")}
          >
            <div className="list">
              {selectedManagerDashNotes.length ? selectedManagerDashNotes.map((note) => (
                <div key={note.id} className="history-row dashboard-reminder-card">
                  <div className="prominent-row">
                    <strong>{note.title}</strong>
                    <span className={`metric-pill metric-pill-${note.cadence === "weekly" ? "yellow" : "blue"}`}>
                      {note.audience === "team" ? "team" : "adjuster"}
                    </span>
                  </div>
                  <div style={{ marginTop: 8 }}>{note.body}</div>
                  <div className="muted" style={{ marginTop: 8 }}>
                    {note.audience === "team" ? "Visible to all adjusters" : `Visible to ${note.targetDisplayName ?? "selected adjuster"}`}
                  </div>
                </div>
              )) : <div className="history-row">No manager notes match this current team or adjuster selection.</div>}
            </div>
          </ToolPanel>
        </div>

        <div className="page-grid two-col manager-command-grid">
          <ToolPanel
            title="Starred Claims"
            subtitle="Quick-return files from the current manager scope."
            collapsed={collapsedPanels.quickActions}
            onToggle={() => togglePanel("quickActions")}
          >
            <div className="list">
              {selectedManagerStarredClaims.length ? selectedManagerStarredClaims.map((claim) => (
                <button key={claim.id} type="button" className="manager-quick-card" onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                  <strong>{claim.insuredName}</strong>
                  <span>{claim.claimNumber} | {claim.lossType.toUpperCase()}</span>
                  <span>{claim.nextAction}</span>
                </button>
              )) : <div className="history-row">No starred claims in this current selection.</div>}
            </div>
          </ToolPanel>

          <ToolPanel
            title="Needs Review"
            subtitle="Supportive review queue based on current manager scope."
            collapsed={collapsedPanels.flaggedClaims}
            onToggle={() => togglePanel("flaggedClaims")}
          >
            <div className="list">
              {selectedManagerNeedsReviewClaims.length ? selectedManagerNeedsReviewClaims.map((claim) => {
                const flag = evaluateClaimFlag(claim);
                const supportive = getSupportiveFlagLabel(flag?.level);
                return (
                  <button key={claim.id} type="button" className={`manager-flag-card ${supportive.tone}`} onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                    <div className="manager-flag-head">
                      <strong>{claim.insuredName}</strong>
                      <span className={`risk-badge ${supportive.tone}`}>{supportive.label}</span>
                    </div>
                    <div className="muted">{claim.claimNumber} | {claim.lossType.toUpperCase()}</div>
                    <p>{flag?.reason}</p>
                  </button>
                );
              }) : <div className="history-row">No claims in the current scope need review.</div>}
            </div>
          </ToolPanel>
        </div>
      </div>
    );
  }

  function renderAnalytics() {
    return (
      <div className="page-grid">
        <div className="page-grid two-col manager-command-grid">
          <ToolPanel
            title="Monthly Data Intake"
            subtitle="Upload review files with reviewer identity, quality, NPS, and time-to-pay fields so the dashboard can match each login against the team."
            collapsed={collapsedPanels.uploads}
            onToggle={() => togglePanel("uploads")}
          >
            <div className="manager-filter-bar">
              <label>
                Period
                <select value={periodFilter} onChange={(event) => setPeriodFilter(event.target.value)}>
                  {availablePeriods.map((period) => (
                    <option key={period} value={period}>
                      {period === "all" ? "All periods" : period}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Claim type
                <select value={claimTypeFilter} onChange={(event) => setClaimTypeFilter(event.target.value)}>
                  {availableClaimTypes.map((type) => (
                    <option key={type} value={type}>
                      {type === "all" ? "All claim types" : type.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="manager-inline-actions">
              <label className="ghost-button file-button">
                Upload Excel review file
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleUpload(file);
                  }}
                />
              </label>
              <button type="button" className="primary-button" onClick={() => void loadSandboxMode()}>
                {sandboxActive ? "Refresh sandbox mode" : "Start sandbox mode"}
              </button>
            </div>
            <div className="manager-upload-summary">
              <div className="history-row">Uploaded records in view: {filteredRecords.length}</div>
              <div className="history-row">Recommended columns: month, username or login, email, quality score, NPS score, manager comment, customer comment, time to pay.</div>
              <div className="history-row">Low-quality claim issues tracked: {filteredSummary.topIssues.length} | Promoter themes detected: {filteredSummary.topPromoterThemes.length}</div>
            </div>
          </ToolPanel>

          <ToolPanel
            title="Customer Voice Panel Note"
            subtitle="This note appears only at the bottom of the Customer Voice Mix card on the dashboard."
            collapsed={collapsedPanels.dashboardNotes}
            onToggle={() => togglePanel("dashboardNotes")}
          >
            <textarea
              rows={4}
              value={dashboardNotes.find((note) => note.id === "customer-voice-note")?.body ?? ""}
              onChange={(event) => {
                const body = event.target.value;
                setDashboardNotes((current) => {
                  const existing = current.find((note) => note.id === "customer-voice-note");
                  const nextNote: DashboardReminderNote = {
                    id: "customer-voice-note",
                    cadence: "monthly",
                    title: "Customer voice guidance",
                    body,
                    audience: "system",
                    updatedAt: new Date().toISOString(),
                  };
                  return existing
                    ? current.map((note) => (note.id === existing.id ? nextNote : note))
                    : [nextNote, ...current];
                });
              }}
              placeholder="Example: Detractors are clustering around delay language and unclear payment explanations. Coach speed and decision clarity together."
            />
            <div className="manager-inline-actions" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="primary-button"
                onClick={() => void handleCustomerVoiceNoteSave(dashboardNotes.find((note) => note.id === "customer-voice-note")?.body ?? "")}
              >
                Save customer voice note
              </button>
            </div>
          </ToolPanel>

          <ToolPanel
            title="Dashboard Control Board"
            subtitle="Managers decide which visuals appear on the frontline dashboard and how they render."
            collapsed={collapsedPanels.dashboardControls}
            onToggle={() => togglePanel("dashboardControls")}
          >
            <div className="list">
              {analyticsConfig?.widgets.map((widget) => (
                <div key={widget.id} className="card manager-widget-row">
                  <div>
                    <strong>{widget.title}</strong>
                    <div className="muted" style={{ marginTop: 6 }}>
                      Keep visible choices limited while preserving future expansion.
                    </div>
                  </div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={widget.enabled}
                      onChange={(event) => void handleWidgetConfigChange(widget.id, "enabled", event.target.checked)}
                    />
                    Enabled
                  </label>
                  <select
                    value={widget.chartType}
                    onChange={(event) => void handleWidgetConfigChange(widget.id, "chartType", event.target.value as DashboardWidgetChartType)}
                  >
                    <option value="line">Line</option>
                    <option value="bar">Bar</option>
                    <option value="pie">Pie</option>
                  </select>
                </div>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel
            title="Promoter / Detractor Pulse"
            subtitle="A fast monthly input so managers can mark quick wins and misses without editing spreadsheets."
            collapsed={collapsedPanels.sentimentPulse}
            onToggle={() => togglePanel("sentimentPulse")}
          >
            <div className="manager-chip-row" style={{ marginBottom: 14 }}>
              {sentimentSeries.slice(-6).map((entry) => (
                <button
                  key={entry.label}
                  type="button"
                  className={`filter-chip ${sentimentMonth === entry.label ? "active" : ""}`}
                  onClick={() => setSentimentMonth(entry.label)}
                >
                  {entry.label}
                </button>
              ))}
            </div>
            <div className="page-grid two-col">
              <div className="card sentiment-pulse-card sentiment-pulse-card-positive">
                <div className="prominent-row">
                  <div>
                    <strong>Promoters</strong>
                    <div className="muted" style={{ marginTop: 6 }}>Quickly note positive survey wins for {sentimentMonth}.</div>
                  </div>
                  <span className="sentiment-pulse-total">{activeSentimentEntry?.promoters ?? 0}</span>
                </div>
                <div className="manager-inline-actions sentiment-pulse-actions">
                  <button type="button" className="primary-button sentiment-pulse-button positive" onClick={() => void handleSentimentBurst("promoter", 1)}>Yes +1</button>
                  <button type="button" className="ghost-button sentiment-pulse-button positive" onClick={() => void handleSentimentBurst("promoter", 3)}>Add +3</button>
                  <button type="button" className="ghost-button sentiment-pulse-button neutral" onClick={() => void handleSentimentPulse("promoter", -1)}>Undo 1</button>
                </div>
              </div>
              <div className="card sentiment-pulse-card sentiment-pulse-card-negative">
                <div className="prominent-row">
                  <div>
                    <strong>Detractors</strong>
                    <div className="muted" style={{ marginTop: 6 }}>Capture quick misses for {sentimentMonth} with the same ease.</div>
                  </div>
                  <span className="sentiment-pulse-total">{activeSentimentEntry?.detractors ?? 0}</span>
                </div>
                <div className="manager-inline-actions sentiment-pulse-actions">
                  <button type="button" className="primary-button sentiment-pulse-button negative" onClick={() => void handleSentimentBurst("detractor", 1)}>Yes +1</button>
                  <button type="button" className="ghost-button sentiment-pulse-button negative" onClick={() => void handleSentimentBurst("detractor", 3)}>Add +3</button>
                  <button type="button" className="ghost-button sentiment-pulse-button neutral" onClick={() => void handleSentimentPulse("detractor", -1)}>Undo 1</button>
                </div>
              </div>
            </div>
          </ToolPanel>
        </div>

        <ToolPanel
          title="Login-Matched Benchmarks"
          subtitle="Upload one workbook and the dashboard will sort user versus team from login identity, without hand-entered monthly benchmark edits."
          collapsed={collapsedPanels.comparisonData}
          onToggle={() => togglePanel("comparisonData")}
        >
          <div className="page-grid" style={{ gap: 14 }}>
            <div className="card">
              <div className="prominent-row">
                <div>
                  <strong>Current identity match</strong>
                  <div className="muted" style={{ marginTop: 6 }}>
                    This is the login identity the dashboard will use when it decides what counts as the user versus the team.
                  </div>
                </div>
                <span className="metric-pill metric-pill-blue">{sessionIdentity.identityProvider.toUpperCase()} | {sessionIdentity.authMode}</span>
              </div>
              <div className="manager-upload-summary" style={{ marginTop: 14 }}>
                <div className="history-row">
                  <strong>{sessionIdentity.displayName}</strong>
                  <div className="muted" style={{ marginTop: 6 }}>
                    username: {sessionIdentity.loginName} | email: {sessionIdentity.email}
                  </div>
                </div>
                <div className="history-row">
                  <strong>{matchedReviewerCount} uploaded reviews matched to this login</strong>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Future Okta or desktop sign-on can populate this same identity object, so imported reviewer rows automatically map to the logged-in handler.
                  </div>
                </div>
              </div>
            </div>

            <div className="page-grid two-col manager-command-grid">
              <div className="card">
                <strong>Imported reviewer coverage</strong>
                <div className="list" style={{ marginTop: 12 }}>
                  {importedReviewers.length ? importedReviewers.slice(0, 6).map((reviewer) => (
                    <div key={reviewer.login} className="history-row">
                      <div className="prominent-row">
                        <strong>{reviewer.name}</strong>
                        <span className="muted">{reviewer.recordCount} reviews</span>
                      </div>
                      <div className="muted" style={{ marginTop: 6 }}>
                        {reviewer.login || reviewer.email || "No login found"} | {reviewer.monthCount} months
                      </div>
                    </div>
                  )) : <div className="history-row">Upload a workbook that includes reviewer name, username or login, email, quality score, and time-to-pay fields.</div>}
                </div>
              </div>

              <div className="card">
                <strong>Derived dashboard preview</strong>
                <div className="list" style={{ marginTop: 12 }}>
                  {comparisonPreview.length ? comparisonPreview.slice(-4).map((entry) => (
                    <div key={entry.label} className="history-row">
                      <div className="prominent-row">
                        <strong>{entry.label}</strong>
                        <span className="muted">{entry.matchedCount ? `${entry.matchedCount} matched review${entry.matchedCount === 1 ? "" : "s"}` : "Using closest fallback"}</span>
                      </div>
                      <div className="muted" style={{ marginTop: 6 }}>
                        Time to pay {entry.userTimeToPay} vs {entry.teamTimeToPay} | Quality {entry.userQuality} vs {entry.teamQuality}
                      </div>
                    </div>
                  )) : <div className="history-row">Once upload data is available, the last four months of user-versus-team calculations will preview here.</div>}
                </div>
              </div>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          title="Trend Visuals"
          subtitle="A calm mix of line, distribution, and comparison charts makes trends visible without overloading the page."
          collapsed={collapsedPanels.trendCharts}
          onToggle={() => togglePanel("trendCharts")}
        >
          <div className="page-grid analytics-grid">
            <div className="card chart-card">
              <strong>Quality and NPS over time</strong>
              <svg viewBox="0 0 380 180" className="chart-svg" role="img" aria-label="Quality and NPS trend">
                <path d={buildTrendPath(monthlyTrend.map((point) => point.quality))} fill="none" stroke="var(--primary)" strokeWidth="4" />
                <path d={buildTrendPath(monthlyTrend.map((point) => point.nps))} fill="none" stroke="var(--success)" strokeWidth="4" />
              </svg>
              <div className="chart-axis">
                {monthlyTrend.map((point) => (
                  <div key={point.label}>
                    <strong>{point.label}</strong>
                    <span>Q {point.quality}</span>
                    <span>NPS {point.nps}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card chart-card">
              <strong>Issue and promoter distribution</strong>
              <div className="trend-stack">
                <div className="trend-stack-bars">
                  {selectedInsightDetail.items.slice(0, 4).map((item, index) => (
                    <span
                      key={item.label}
                      style={{
                        height: `${40 + item.count * 18}px`,
                        background: index % 2 === 0 ? "var(--primary)" : "var(--success)",
                      }}
                    />
                  ))}
                </div>
                <div className="chart-axis">
                  {selectedInsightDetail.items.slice(0, 4).map((item) => (
                    <div key={item.label}>
                      <strong>{item.label}</strong>
                      <span>{item.count} mentions</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </ToolPanel>

        {renderInsights()}
      </div>
    );
  }

  function renderInsights() {
    return (
      <div className="page-grid">
        <ToolPanel
          title="Theme Cards"
          subtitle="The four most important quality and customer patterns are grouped into one easy drill-down surface."
          collapsed={collapsedPanels.insightCards}
          onToggle={() => togglePanel("insightCards")}
        >
          <div className="manager-insight-grid">
            <InsightCard title="Top issues" items={filteredSummary.topIssues} active={selectedInsight === "issues"} onClick={() => setSelectedInsight("issues")} />
            <InsightCard title="Top strengths" items={filteredSummary.topStrengths} active={selectedInsight === "strengths"} onClick={() => setSelectedInsight("strengths")} />
            <InsightCard title="Detractor themes" items={filteredSummary.topDetractorThemes} active={selectedInsight === "detractors"} onClick={() => setSelectedInsight("detractors")} />
            <InsightCard title="Promoter themes" items={filteredSummary.topPromoterThemes} active={selectedInsight === "promoters"} onClick={() => setSelectedInsight("promoters")} />
          </div>
        </ToolPanel>

        <div className="page-grid two-col manager-command-grid">
          <ToolPanel
            title="AI Trend Workbench"
            subtitle="Structured summaries help managers move from theme detection into coaching actions."
            collapsed={collapsedPanels.drilldown}
            onToggle={() => togglePanel("drilldown")}
          >
            <div className="manager-drilldown">
              <div className="manager-drilldown-header">
                <strong>{selectedInsightDetail.title}</strong>
                <span className={`metric-pill metric-pill-${selectedInsightDetail.tone === "positive" ? "green" : "red"}`}>
                  {selectedInsightDetail.tone === "positive" ? "Reinforce" : "Coach next"}
                </span>
              </div>
              <p>{buildThemeSentence(selectedInsightDetail.title, selectedInsightDetail.items, selectedInsightDetail.tone)}</p>
              <div className="manager-chip-row">
                {selectedInsightDetail.items.map((item) => (
                  <button key={item.label} type="button" className="manager-chip manager-chip-button">
                    {item.label} | {item.count}
                  </button>
                ))}
              </div>
              <div className="note-preview">
                Recommended follow-through: update checklist phrasing, review the matching manager hint, and add one action plan for the next calibration round.
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            title="Word Clouds"
            subtitle="Comment frequency becomes more readable when grouped into the language managers and customers repeat most."
            collapsed={collapsedPanels.wordClouds}
            onToggle={() => togglePanel("wordClouds")}
          >
            <div className="page-grid two-col">
              <div className="card">
                <strong>Manager feedback cloud</strong>
                <WordCloud words={filteredSummary.managerWordCloud} />
              </div>
              <div className="card">
                <strong>Customer feedback cloud</strong>
                <WordCloud words={filteredSummary.customerWordCloud} />
              </div>
            </div>
          </ToolPanel>
        </div>
      </div>
    );
  }

  function renderCollaboration() {
    return (
      <div className="page-grid">
        <div className="page-grid two-col manager-command-grid">
          <ToolPanel
            title="Manager Notes"
            subtitle="Discussion stays separate from tasks so collaboration remains easy to scan."
            collapsed={collapsedPanels.comments}
            onToggle={() => togglePanel("comments")}
          >
            <div className="list">
              <textarea rows={4} value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Add a manager-only observation about claim quality, NPS, or a coaching pattern." />
              <div className="manager-inline-actions">
                <button type="button" className="primary-button" onClick={addComment}>Save note</button>
              </div>
              {comments.length ? comments.map((comment) => (
                <div key={comment.id} className="history-row">
                  <strong>{comment.target}</strong>
                  <div style={{ marginTop: 6 }}>{comment.body}</div>
                  <div className="muted" style={{ marginTop: 8 }}>{comment.createdAt}</div>
                </div>
              )) : <div className="history-row">No discussion saved yet. Add short manager-only notes here.</div>}
            </div>
          </ToolPanel>

          <ToolPanel
            title="Action Plans"
            subtitle="Progress stays visible without mixing pending work into the discussion feed."
            collapsed={collapsedPanels.tasks}
            onToggle={() => togglePanel("tasks")}
          >
            <div className="form-grid">
              <label>
                Action item
                <input value={taskDraft.title} onChange={(event) => setTaskDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Create a coaching or review task" />
              </label>
              <label>
                Owner
                <input value={taskDraft.owner} onChange={(event) => setTaskDraft((current) => ({ ...current, owner: event.target.value }))} placeholder="Manager or reviewer" />
              </label>
              <label>
                Due date
                <input type="date" value={taskDraft.dueDate} onChange={(event) => setTaskDraft((current) => ({ ...current, dueDate: event.target.value }))} />
              </label>
              <div className="checkbox-row">
                <button type="button" className="primary-button" onClick={addTask}>Add action plan</button>
              </div>
            </div>
            <div className="list" style={{ marginTop: 14 }}>
              {tasks.length ? tasks.map((task) => (
                <button key={task.id} type="button" className={`card manager-task-card ${task.completed ? "completed-action" : "pending-action"}`} onClick={() => toggleTask(task.id)}>
                  <div className="prominent-row">
                    <div>
                      <strong>{task.title}</strong>
                      <div className="muted" style={{ marginTop: 6 }}>{task.owner} | Due {task.dueDate}</div>
                    </div>
                    <span className="manager-task-state">{task.completed ? "Completed" : "Open"}</span>
                  </div>
                </button>
              )) : <div className="history-row">No action plans yet. Create one from an insight or flagged claim above.</div>}
            </div>
          </ToolPanel>
        </div>

        <ToolPanel
          title="Audit Activity"
          subtitle="All manager-side changes should remain visible so this hub can map cleanly to backend audit logs later."
          collapsed={collapsedPanels.activity}
          onToggle={() => togglePanel("activity")}
        >
          <div className="list">
            {(activityLog.length ? activityLog : [{ id: "starter", title: "Workspace ready", detail: "No manager actions logged yet in this session.", createdAt: new Date().toLocaleString() }]).map((entry) => (
              <div key={entry.id} className="history-row">
                <div className="prominent-row">
                  <strong>{entry.title}</strong>
                  <span className="muted">{entry.createdAt}</span>
                </div>
                <div style={{ marginTop: 6 }}>{entry.detail}</div>
              </div>
            ))}
          </div>
        </ToolPanel>
      </div>
    );
  }

  function renderControls() {
    return (
      <div className="page-grid">
        <ToolPanel
          title="Controls Wizard"
          subtitle="Move through one metric group at a time so thresholds stay editable without turning the page into a settings dump."
          collapsed={collapsedPanels.thresholds}
          onToggle={() => togglePanel("thresholds")}
        >
          <div className="wizard-shell wizard-shell-embedded">
            <div className="panel wizard-nav">
              <h3 style={{ marginTop: 0 }}>Metric Group</h3>
              <div className="list">
                {metricCategories.map((category, index) => (
                  <button
                    key={category}
                    type="button"
                    className={`step-pill step-pill-button ${activeControlCategory === category ? "active" : ""}`}
                    onClick={() => setActiveControlCategory(category)}
                  >
                    <span>{index + 1}</span>
                    <div>
                      <strong>{category.toUpperCase()}</strong>
                      <div className="muted">{metricsLibrary.filter((metric) => metric.category === category).length} metrics in this group</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="page-grid">
                <div className="section-heading">
                  <div>
                    <h3 style={{ margin: 0 }}>{activeControlCategory.toUpperCase()} Controls</h3>
                    <div className="muted" style={{ marginTop: 6 }}>
                      Adjust targets and stoplight thresholds for the selected metric group. Changes feed the dashboard and future rules.
                    </div>
                  </div>
                </div>

                {thresholds && activeControlCategory === "workflow" ? (
                  <div className="card metric-library-card">
                    <div className="prominent-row">
                      <div>
                        <strong>Claim Stage Mix</strong>
                        <div className="muted" style={{ marginTop: 6 }}>Days since notice of loss that define green, yellow, and red on the dashboard.</div>
                      </div>
                      <span className="metric-pill metric-pill-blue">workflow</span>
                    </div>
                    <div className="threshold-grid manager-threshold-grid">
                      <label>
                        Green
                        <input type="number" value={thresholds.stageMix.green} onChange={(event) => void handleThresholdChange("stageMix", "green", Number(event.target.value))} />
                      </label>
                      <label>
                        Yellow
                        <input type="number" value={thresholds.stageMix.yellow} onChange={(event) => void handleThresholdChange("stageMix", "yellow", Number(event.target.value))} />
                      </label>
                      <label>
                        Target
                        <input type="number" value={thresholds.stageMix.target} onChange={(event) => void handleThresholdChange("stageMix", "target", Number(event.target.value))} />
                      </label>
                    </div>
                  </div>
                ) : null}

                <div className="list">
                  {controlMetrics.length ? controlMetrics.map((metric) => (
                    <div key={metric.id} className="card metric-library-card">
                      <div className="prominent-row">
                        <div>
                          <strong>{metric.label}</strong>
                          <div className="muted" style={{ marginTop: 6 }}>{metric.description}</div>
                        </div>
                        <span className={`metric-pill metric-pill-${getMetricCategoryTone(metric.category)}`}>{metric.category}</span>
                      </div>
                      <div className="threshold-grid">
                        <label>
                          Target
                          <input type="number" value={metric.target} onChange={(event) => void handleMetricChange(metric.id, "target", Number(event.target.value))} />
                        </label>
                        <label>
                          Green
                          <input type="number" value={metric.green} onChange={(event) => void handleMetricChange(metric.id, "green", Number(event.target.value))} />
                        </label>
                        <label>
                          Yellow
                          <input type="number" value={metric.yellow} onChange={(event) => void handleMetricChange(metric.id, "yellow", Number(event.target.value))} />
                        </label>
                      </div>
                      <div className="manager-inline-actions">
                        <label className="checkbox-row" style={{ paddingTop: 0 }}>
                          <input type="checkbox" checked={metric.enabled} onChange={(event) => void handleMetricChange(metric.id, "enabled", event.target.checked)} />
                          Enabled
                        </label>
                        {metric.source === "manager" ? (
                          <button type="button" className="ghost-button" onClick={() => void handleRemoveMetric(metric.id)}>
                            Remove
                          </button>
                        ) : null}
                      </div>
                    </div>
                  )) : <div className="history-row">No metrics have been added to this group yet.</div>}
                </div>

                <div className="card">
                  <strong>Add future metric</strong>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Use this area to create a new performance measure the team may want to track later, then set its target and green/yellow thresholds so it can be added into future dashboard views and review logic.
                  </div>
                  <div className="form-grid" style={{ marginTop: 12 }}>
                    <label>
                      Metric label
                      <input value={metricDraft.label} onChange={(event) => setMetricDraft((current) => ({ ...current, label: event.target.value }))} placeholder="Add a future metric" />
                    </label>
                    <label>
                      Category
                      <select value={metricDraft.category} onChange={(event) => setMetricDraft((current) => ({ ...current, category: event.target.value as ManagerMetricCategory }))}>
                        {metricCategories.map((category) => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </select>
                    </label>
                    <label className="full-span">
                      Description
                      <textarea rows={3} value={metricDraft.description} onChange={(event) => setMetricDraft((current) => ({ ...current, description: event.target.value }))} placeholder="Describe how this metric should be interpreted." />
                    </label>
                    <label>
                      Target
                      <input type="number" value={metricDraft.target} onChange={(event) => setMetricDraft((current) => ({ ...current, target: event.target.value }))} />
                    </label>
                    <label>
                      Green
                      <input type="number" value={metricDraft.green} onChange={(event) => setMetricDraft((current) => ({ ...current, green: event.target.value }))} />
                    </label>
                    <label>
                      Yellow
                      <input type="number" value={metricDraft.yellow} onChange={(event) => setMetricDraft((current) => ({ ...current, yellow: event.target.value }))} />
                    </label>
                  </div>
                  <div className="manager-inline-actions" style={{ marginTop: 14 }}>
                    <button type="button" className="primary-button" onClick={() => void handleAddMetric()}>Add metric</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </ToolPanel>
      </div>
    );
  }

  function renderHall() {
    return (
      <ToolPanel
        title="Hall of Fame"
        subtitle="Display-only examples keep strong handling visible and educational without turning this into a novelty feature."
        collapsed={collapsedPanels.hall}
        onToggle={() => togglePanel("hall")}
      >
        <div className="manager-hall-grid">
          {featuredClaims.length ? featuredClaims.map((claim) => (
            <button key={claim.id} type="button" className="hall-card" onClick={() => navigate("/claims")}>
              <span className="kicker">{claim.tag}</span>
              <strong>{claim.title}</strong>
              <div className="muted">{claim.claimNumber} | {claim.insuredName}</div>
              <p>{claim.reason}</p>
              <span className="manager-link">Open claim review</span>
            </button>
          )) : <div className="history-row">No featured claims are available yet. Add them from live claim handling once scrubbed and approved.</div>}
        </div>
      </ToolPanel>
    );
  }

  function renderHints() {
    return (
      <ToolPanel
        title="Manager Hints Wizard"
        subtitle="Edit the guidance that appears above step notes on the Claims side, using the same checkpoint flow as the workflow setup wizard."
        collapsed={collapsedPanels.hintsWizard}
        onToggle={() => togglePanel("hintsWizard")}
      >
        <div className="wizard-shell wizard-shell-embedded">
          <div className="panel wizard-nav">
            <h3 style={{ marginTop: 0 }}>Claim Type</h3>
            <div className="manager-chip-row" style={{ marginBottom: 14 }}>
              {hintLossTypes.map((lossType) => (
                <button
                  key={lossType}
                  type="button"
                  className={`filter-chip ${activeHintLossType === lossType ? "active" : ""}`}
                  onClick={() => setActiveHintLossType(lossType)}
                >
                  {lossType.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="list">
              {hintSteps.map((step, index) => (
                <button
                  key={step.key}
                  type="button"
                  className={`step-pill step-pill-button ${activeHintStepKey === step.key ? "active" : ""}`}
                  onClick={() => setActiveHintStepKey(step.key)}
                >
                  <span>{index + 1}</span>
                  <div>
                    <strong>{step.label}</strong>
                    <div className="muted">{step.stage} | Claim-type specific manager note</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="page-grid">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>{activeHintLossType.toUpperCase()} | {activeHintStepKey}</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    This note appears above the text bar available to the adjuster in the claim checklist.
                  </div>
                </div>
              </div>
              <textarea
                rows={6}
                value={activeHint?.body ?? ""}
                onChange={(event) => {
                  const body = event.target.value;
                  setHints((current) => {
                    const existing = current.find((hint) => hint.lossType === activeHintLossType && hint.stepKey === activeHintStepKey);
                    if (!existing) {
                      return [
                        ...current,
                        {
                          id: `hint-${activeHintLossType}-${activeHintStepKey}`,
                          organizationId: "org-1",
                          lossType: activeHintLossType,
                          stepKey: activeHintStepKey,
                          body,
                          updatedAt: new Date().toISOString(),
                        },
                      ];
                    }
                    return current.map((hint) =>
                      hint.lossType === activeHintLossType && hint.stepKey === activeHintStepKey ? { ...hint, body } : hint,
                    );
                  });
                }}
                placeholder="Example: Remind the handler to confirm coverage context, set expectations, and capture the most important file note detail before moving on."
              />
              <div className="note-preview">
                Preview on Claims: {activeHint?.body || "No manager guidance saved for this claim type and step yet."}
              </div>
              <div className="manager-inline-actions">
                <button type="button" className="primary-button" onClick={() => void handleHintWizardSave()}>
                  Save hint
                </button>
              </div>

              <div className="card" style={{ marginTop: 16 }}>
                <div className="section-heading">
                  <div>
                    <strong>Manager Suggestions</strong>
                    <div className="muted" style={{ marginTop: 6 }}>
                      These macros appear in the claim Customize tab and give handlers phrasing guidance for each checkmark in this step.
                    </div>
                  </div>
                </div>
                <div className="list" style={{ marginTop: 12 }}>
                  {activeHintStep?.items.map((item) => {
                    const suggestion =
                      suggestions.find(
                        (entry) =>
                          entry.lossType === activeHintLossType &&
                          entry.stepKey === activeHintStepKey &&
                          entry.checklistItemKey === item.key,
                      )?.body ?? "";
                    return (
                      <div key={item.key} className="card">
                        <strong>{item.label}</strong>
                        <textarea
                          rows={3}
                          value={suggestion}
                          onChange={(event) => {
                            const body = event.target.value;
                            setSuggestions((current) => {
                              const existing = current.find(
                                (entry) =>
                                  entry.lossType === activeHintLossType &&
                                  entry.stepKey === activeHintStepKey &&
                                  entry.checklistItemKey === item.key,
                              );
                              if (!existing) {
                                return [
                                  ...current,
                                  {
                                    id: `suggestion-${activeHintLossType}-${activeHintStepKey}-${item.key}`,
                                    organizationId: "org-1",
                                    lossType: activeHintLossType,
                                    stepKey: activeHintStepKey,
                                    checklistItemKey: item.key,
                                    body,
                                    updatedAt: new Date().toISOString(),
                                  },
                                ];
                              }
                              return current.map((entry) =>
                                entry.lossType === activeHintLossType &&
                                entry.stepKey === activeHintStepKey &&
                                entry.checklistItemKey === item.key
                                  ? { ...entry, body }
                                  : entry,
                              );
                            });
                          }}
                          placeholder="Example: For this claim type, explain the phrasing or detail you want the handler to carry into the generated file note."
                        />
                      </div>
                    );
                  }) ?? <div className="history-row">No checklist items are available for this step yet.</div>}
                </div>
                <div className="manager-inline-actions" style={{ marginTop: 14 }}>
                  <button type="button" className="primary-button" onClick={() => void handleManagerSuggestionSave()}>
                    Save suggestions
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>
    );
  }

  function renderSandbox() {
    return (
      <ToolPanel
        title="Sandbox / Test Mode"
        subtitle="Safe dummy data lets teams test uploads, flags, and analytics without exposing real claim information."
        collapsed={collapsedPanels.sandbox}
        onToggle={() => togglePanel("sandbox")}
      >
        <div className="page-grid two-col manager-command-grid">
          <div className="card">
            <strong>Sandbox controls</strong>
            <p className="muted">Seed the whole product with safe demo claims, metrics, stored history, and deleted inventory so someone can understand the system in one walkthrough.</p>
            <div className="manager-inline-actions">
              <button type="button" className="primary-button" onClick={() => void loadSandboxMode()}>
                {sandboxActive ? "Re-seed sandbox" : "Enter sandbox mode"}
              </button>
              <button type="button" className="ghost-button" onClick={() => void randomizeSandboxMode()} disabled={!sandboxActive}>
                Fully randomize sandbox
              </button>
              <button type="button" className="ghost-button" onClick={() => void leaveSandboxMode()} disabled={!sandboxActive}>
                Return to starter data
              </button>
            </div>
          </div>
          <div className="card">
            <strong>Safe coverage</strong>
            <div className="history-row">Seeds 7 to 10 demo claims with varied progress and statuses.</div>
            <div className="history-row">Includes open, pending, stored, and deleted claim examples.</div>
            <div className="history-row">Supports SLA, quality, and NPS chart storytelling immediately.</div>
          </div>
        </div>
      </ToolPanel>
    );
  }

  function renderActiveTab() {
    switch (activeTab) {
      case "overview":
        return renderOverview();
      case "manager-dashboard":
        return renderManagerDashboard();
      case "analytics":
        return renderAnalytics();
      case "hints":
        return renderHints();
      case "controls":
        return renderControls();
      case "hall":
        return renderHall();
      case "sandbox":
        return renderSandbox();
      default:
        return null;
    }
  }

  return (
    <section className="page page-grid manager-page">
      <PageIntro
        kicker="Manager Dashboard"
        title="Team Dashboard, Adjuster Oversight, Better Coaching"
        description="This page is the manager dashboard. It is the team-facing side of the product, while Dashboard, Intake, Claims, and Claims Browser remain adjuster-facing workspaces."
      />

      <div className="manager-command-header panel">
        <div>
          <div className="manager-role-chip">Manager-only workspace</div>
          <h3 style={{ margin: "10px 0 0" }}>{currentTabMeta.label}</h3>
          <div className="muted" style={{ marginTop: 8 }}>{currentTabMeta.description}</div>
          <div className="muted" style={{ marginTop: 8 }}>
            {activeMetrics.length} active metrics | {filteredRecords.length} uploaded records in view
          </div>
        </div>
        <div className="manager-command-actions">
          <button type="button" className="ghost-button" onClick={() => setActiveTab("analytics")}>Review uploads</button>
          <button type="button" className="ghost-button" onClick={() => setActiveTab("analytics")}>Open AI insights</button>
          <button type="button" className="primary-button" onClick={() => setActiveTab("controls")}>Adjust controls</button>
        </div>
      </div>

      <div className="manager-tab-strip panel">
        {managerTabs.map((tab) => (
          <button key={tab.key} type="button" className={`manager-tab-button ${activeTab === tab.key ? "active" : ""}`} onClick={() => setActiveTab(tab.key)}>
            <strong>{tab.label}</strong>
            <span>{tab.description}</span>
          </button>
        ))}
      </div>

      {activeTab === "overview" ? (
        <div className="hero-band">
          <div className="hero-stat">
            <span className="eyebrow">Average Handling Time</span>
            <strong>{handlingTimeNow} days</strong>
            <span className="muted">Pre vs post system impact stays visible at the top.</span>
          </div>
          <div className="hero-stat">
            <span className="eyebrow">Time Saved</span>
            <strong>{timeSavedPerClaim} days</strong>
            <span className="muted">Estimated time reduction per claim from guided workflow adoption.</span>
          </div>
          <div className="hero-stat">
            <span className="eyebrow">Quality</span>
            <strong>{qualityNow}</strong>
            <span className="muted">Current uploaded quality signal across the selected manager view.</span>
          </div>
        </div>
      ) : null}

      {saveMessage ? <div className="success-box">{saveMessage}</div> : null}

      {renderActiveTab()}
    </section>
  );
}
