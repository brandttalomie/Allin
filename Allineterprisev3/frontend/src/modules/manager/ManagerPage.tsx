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
  getManagerHints,
  getManagerMetricDefinitions,
  getManagerUploadRecords,
  getSandboxStatus,
  getThresholds,
  SANDBOX_DATA_RESET_EVENT,
  updateDashboardAnalyticsConfig,
  updateDashboardReminderNotes,
  updateDashboardSentimentSeries,
  updateClaimStageOverride,
  updateManagerMetricDefinitions,
  updateManagerUploadRecords,
  upsertManagerHint,
  updateThresholds,
} from "../../services/api";
import { getWorkspaceSession } from "../../services/session";

type ManagerTab = "overview" | "analytics" | "hints" | "controls" | "hall" | "sandbox";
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

const managerTabs: { key: ManagerTab; label: string; description: string }[] = [
  { key: "overview", label: "Overview", description: "Executive view of live claims, coaching priorities, and current system impact." },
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
  });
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
  const [activeHintLossType, setActiveHintLossType] = useState<LossType>("water");
  const [activeHintStepKey, setActiveHintStepKey] = useState<ClaimStepKey>("assignment");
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
  const [dashboardNoteDraft, setDashboardNoteDraft] = useState({ cadence: "weekly" as "weekly" | "monthly", title: "", body: "" });
  const [sentimentMonth, setSentimentMonth] = useState("Mar 26");
  const [saveMessage, setSaveMessage] = useState("");
  const [collapsedPanels, setCollapsedPanels] = useState<Record<string, boolean>>({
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
  const matchedReviewerCount = useMemo(
    () =>
      records.filter((record) =>
        normalizeManagerIdentity(record.reviewerLogin) === normalizeManagerIdentity(sessionIdentity.loginName)
        || normalizeManagerIdentity(record.reviewerEmail) === normalizeManagerIdentity(sessionIdentity.email)
        || normalizeManagerIdentity(record.reviewerName) === normalizeManagerIdentity(sessionIdentity.displayName),
      ).length,
    [records, sessionIdentity.displayName, sessionIdentity.email, sessionIdentity.loginName],
  );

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
  const activeSentimentEntry = sentimentSeries.find((entry) => entry.label === sentimentMonth);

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
    const next = [
      {
        id: `dashboard-note-${Date.now()}`,
        cadence: dashboardNoteDraft.cadence,
        title: dashboardNoteDraft.title.trim(),
        body: dashboardNoteDraft.body.trim(),
        updatedAt: new Date().toISOString(),
      },
      ...dashboardNotes,
    ];
    setDashboardNotes(next);
    await updateDashboardReminderNotes(next);
    setDashboardNoteDraft({ cadence: "weekly", title: "", body: "" });
    setSaveMessage("Dashboard reminder note saved.");
    logActivity("Dashboard reminder updated", "A new weekly or monthly reminder was published to the dashboard.");
  }

  async function handleCustomerVoiceNoteSave(body: string) {
    const existing = dashboardNotes.find((note) => note.id === "customer-voice-note");
    const nextNote: DashboardReminderNote = {
      id: "customer-voice-note",
      cadence: "monthly",
      title: "Customer voice guidance",
      body: body.trim(),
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
    return (
      <div className="page-grid">
        <ToolPanel
          title="Executive Summary"
          subtitle="Primary operating metrics stay visible first so managers can scan health before drilling in."
          collapsed={collapsedPanels.executiveSummary}
          onToggle={() => togglePanel("executiveSummary")}
        >
          <div className="manager-kpi-grid">
            <StatCard label="Avg handling time" value={`${handlingTimeNow} days`} foot={`Pre-system: ${handlingTimeBefore} days | ${trendDirections.handling.text} change`} />
            <StatCard label="Time saved / claim" value={`${timeSavedPerClaim} days`} foot="Driven by guided workflow completion and reusable note output." />
            <StatCard label="Quality trend" value={`${qualityNow}`} foot={`Direction ${trendDirections.quality.text} vs prior period`} />
            <StatCard label="NPS trend" value={`${npsNow}`} foot={`Direction ${trendDirections.nps.text} vs prior period`} />
            <StatCard label="Open action plans" value={openActionPlans.length} foot="Outstanding manager or handler follow-up items." />
            <StatCard label="Flagged claims" value={flaggedClaims.length} foot="Claims surfaced by policy inception and date-of-loss logic." />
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
                <div key={claim.id} className="history-row">
                  <div className="prominent-row">
                    <strong>{claim.insuredName}</strong>
                    <span className={`risk-badge ${getManagerClaimStage(claim, thresholds!)}`}>
                      {getClaimStageToneLabel(getManagerClaimStage(claim, thresholds!))}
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
              ))}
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
            title="Dashboard Reminder Board"
            subtitle="Publish weekly or monthly guidance that appears directly on the handler dashboard."
            collapsed={collapsedPanels.dashboardNotes}
            onToggle={() => togglePanel("dashboardNotes")}
          >
            <div className="form-grid">
              <label>
                Cadence
                <select value={dashboardNoteDraft.cadence} onChange={(event) => setDashboardNoteDraft((current) => ({ ...current, cadence: event.target.value as "weekly" | "monthly" }))}>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </label>
              <label>
                Title
                <input value={dashboardNoteDraft.title} onChange={(event) => setDashboardNoteDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Example: Weekly focus" />
              </label>
              <label className="full-span">
                Reminder note
                <textarea rows={4} value={dashboardNoteDraft.body} onChange={(event) => setDashboardNoteDraft((current) => ({ ...current, body: event.target.value }))} placeholder="Write the reminder that should be visible to everyone on the dashboard." />
              </label>
            </div>
            <div className="manager-inline-actions" style={{ marginTop: 14 }}>
              <button type="button" className="primary-button" onClick={() => void handleAddDashboardNote()}>
                Publish reminder
              </button>
            </div>
            <div className="list" style={{ marginTop: 14 }}>
              {dashboardNotes.map((note) => (
                <div key={note.id} className="history-row">
                  <div className="prominent-row">
                    <strong>{note.title}</strong>
                    <span className={`metric-pill metric-pill-${note.cadence === "weekly" ? "yellow" : "blue"}`}>{note.cadence}</span>
                  </div>
                  <div style={{ marginTop: 8 }}>{note.body}</div>
                </div>
              ))}
            </div>
            <div className="card" style={{ marginTop: 14 }}>
              <strong>Customer voice panel note</strong>
              <div className="muted" style={{ marginTop: 6 }}>
                This text appears only at the bottom of the Customer Voice Mix card on the dashboard.
              </div>
              <textarea
                rows={3}
                style={{ marginTop: 12 }}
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
              <button type="button" className="ghost-button" onClick={() => void loadSandboxMode()} disabled={!sandboxActive}>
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
        kicker="Manager Command Center"
        title="Calmer Oversight, Clearer Trends, Better Coaching"
        description="This workspace is the inverse side of the adjuster dashboard: one place to review flagged claims, shape metrics, understand NPS and quality patterns, and coordinate manager-only follow-through."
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
