import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  ClaimRecord,
  DashboardAnalyticsConfig,
  DashboardComparisonPoint,
  DashboardReminderNote,
  DashboardSentimentPoint,
  DashboardToolId,
  DashboardWidgetChartType,
  DashboardWidgetId,
  ManagerThresholds,
  UploadReviewRecord,
  UserDashboardLayout,
} from "../../../../shared/src";
import { PageIntro } from "../../components/PageIntro";
import { StatCard } from "../../components/StatCard";
import { analyzeUploadRecords, buildCommentCloud } from "../../lib/analytics";
import { buildDashboardMetrics, computeClaimProgress, daysBetween, getMetricTone } from "../../lib/metrics";
import { getDashboardPayload, resetUserDashboardLayout, SANDBOX_DATA_RESET_EVENT, updateUserDashboardLayout } from "../../services/api";
import { getWorkspaceSession, getWorkspaceSessionEventName } from "../../services/session";

function categorizeCustomerVoice(records: UploadReviewRecord[]) {
  const buckets = [
    { label: "Communication", color: "#2458e6", keywords: ["communication", "updates", "called", "informed", "explained", "clear", "story"] },
    { label: "Speed", color: "#157347", keywords: ["slow", "quickly", "fast", "delay", "timeline", "timing", "long"] },
    { label: "Decision Clarity", color: "#7b1e2b", keywords: ["payment", "decision", "coverage", "understand", "estimate", "supplement"] },
    { label: "Service", color: "#b7791f", keywords: ["professional", "easy", "responsive", "empathy", "helpful", "process"] },
  ];

  return buckets.map((bucket) => ({
    label: bucket.label,
    color: bucket.color,
    value: records.reduce((sum, record) => {
      const comment = record.customerComment.toLowerCase();
      return sum + (bucket.keywords.some((keyword) => comment.includes(keyword)) ? 1 : 0);
    }, 0),
  }));
}

function getCompletionStage(progress: number) {
  if (progress >= 100) return "green";
  if (progress >= 50) return "yellow";
  return "red";
}

function getNoticeOfLossStage(claim: ClaimRecord, thresholds: ManagerThresholds) {
  if (claim.claimStageOverride) return claim.claimStageOverride;
  const age = daysBetween(claim.notificationDate || claim.lossDate, new Date().toISOString().slice(0, 10)) ?? 0;
  if (age <= thresholds.stageMix.green) return "green";
  if (age <= thresholds.stageMix.yellow) return "yellow";
  return "red";
}

function buildLinePath(values: { value: number }[]) {
  if (values.length === 0) return "";
  const max = Math.max(...values.map((entry) => entry.value), 1);
  const startX = 16;
  const endX = 304;
  return values
    .map((entry, index) => {
      const x = values.length === 1 ? (startX + endX) / 2 : startX + (index / (values.length - 1)) * (endX - startX);
      const y = 140 - (entry.value / max) * 110;
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
}

function buildRangeLabel(values: { label: string }[]) {
  if (values.length <= 1) return values[0]?.label ?? "";
  return `${values[0].label} to ${values[values.length - 1].label}`;
}

function getOverallClaimsTone(stageCounts: { label: string; value: number; percent: number; color: string }[]) {
  const redCount = stageCounts.find((item) => item.label === "Needs Support")?.value ?? 0;
  const yellowCount = stageCounts.find((item) => item.label === "In Motion")?.value ?? 0;
  if (redCount > 0) return "red";
  if (yellowCount > 0) return "yellow";
  return "green";
}

function getLatestActionPlanPreview(claim: ClaimRecord) {
  return claim.actionItems[0]?.text || claim.nextAction;
}

function getWordCloudColor(index: number) {
  const palette = ["#2458e6", "#157347", "#7b1e2b", "#8b5cf6", "#0f766e", "#c47f17"];
  return palette[index % palette.length];
}

function buildPieGradient(values: { value: number; color: string }[]) {
  const total = values.reduce((sum, value) => sum + value.value, 0) || 1;
  let progress = 0;
  const segments = values.map((entry) => {
    const start = progress;
    const amount = (entry.value / total) * 360;
    progress += amount;
    return `${entry.color} ${start}deg ${progress}deg`;
  });
  return `conic-gradient(${segments.join(", ")})`;
}

function getPieDepthColor(color: string) {
  if (color === "#157347") return "#0f5a37";
  if (color === "#7b1e2b") return "#5d1620";
  if (color === "#b7791f") return "#8f5e18";
  if (color === "#2458e6") return "#193fb0";
  return color;
}

function colorMixBadge(color: string) {
  return `color-mix(in srgb, ${color} 16%, var(--panel) 84%)`;
}

function CompactPieChart({
  items,
}: {
  items: { label: string; value: number; color: string; percent?: number }[];
}) {
  const safeItems = items.filter((item) => item.value > 0);
  const total = safeItems.reduce((sum, item) => sum + item.value, 0) || 1;
  const gradientItems = safeItems.length ? safeItems : [{ label: "None", value: 1, color: "var(--line)" }];

  return (
    <div className="compact-pie-layout">
      <div className="compact-pie-stack">
        <div
          className="compact-pie-depth"
          style={{ background: buildPieGradient(gradientItems.map((item) => ({ value: item.value, color: getPieDepthColor(item.color) }))) }}
        />
        <div
          className="compact-pie-top"
          style={{ background: buildPieGradient(gradientItems.map((item) => ({ value: item.value, color: item.color }))) }}
        />
      </div>
      <div className="compact-pie-legend">
        {items.map((item) => {
          const percent = item.percent ?? Math.round((item.value / total) * 100);
          return (
            <div key={item.label} className="compact-pie-legend-row">
              <div className="compact-pie-percent" style={{ background: colorMixBadge(item.color) }}>
                {percent}%
              </div>
              <div className="compact-pie-copy">
                <strong style={{ color: item.color }}>{item.label}</strong>
                <span>{item.value} files</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChartFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="panel">
      <div className="section-heading">
        <div>
          <h3 style={{ margin: 0 }}>{title}</h3>
          <div className="muted" style={{ marginTop: 6 }}>{subtitle}</div>
        </div>
      </div>
      <div style={{ marginTop: 14 }}>{children}</div>
    </div>
  );
}

function DistributionChart({
  type,
  items,
}: {
  type: DashboardWidgetChartType;
  items: { label: string; value: number; color: string }[];
}) {
  const safeItems = items.filter((item) => item.value > 0);

  if (type === "pie") {
    return <CompactPieChart items={safeItems.length ? items : [{ label: "None", value: 1, color: "var(--line)" }]} />;
  }

  const max = Math.max(...items.map((item) => item.value), 1);
  return (
    <div className="list">
      {items.map((item) => (
        <div key={item.label} className="chart-row">
          <div className="section-heading">
            <strong>{item.label}</strong>
            <span className="muted">{item.value}</span>
          </div>
          <div className="progress-track progress-track-tall">
            <span style={{ width: `${(item.value / max) * 100}%`, background: item.color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ComparisonLineChart({
  title,
  values,
  leftKey,
  rightKey,
  leftColor,
  rightColor,
}: {
  title: string;
  values: DashboardComparisonPoint[];
  leftKey: "userTimeToPay" | "userQuality";
  rightKey: "teamTimeToPay" | "teamQuality";
  leftColor: string;
  rightColor: string;
}) {
  const leftAverage = Math.round(values.reduce((sum, entry) => sum + Number(entry[leftKey]), 0) / (values.length || 1));
  const rightAverage = Math.round(values.reduce((sum, entry) => sum + Number(entry[rightKey]), 0) / (values.length || 1));
  const lowerIsBetter = leftKey === "userTimeToPay";
  return (
    <div className="card chart-card">
      <div className="comparison-score-badges">
        <div className="comparison-score-badge comparison-score-badge-red">
          <span className="muted">User</span>
          <strong>{leftAverage}{lowerIsBetter ? "d" : ""}</strong>
        </div>
        <div className="comparison-score-badge comparison-score-badge-green">
          <span className="muted">Team</span>
          <strong>{rightAverage}{lowerIsBetter ? "d" : ""}</strong>
        </div>
      </div>
      <strong>{title}</strong>
      <svg viewBox="0 0 320 170" className="chart-svg" role="img" aria-label={title}>
        <path d="M 16 140 L 304 140" stroke="var(--line)" strokeWidth="2" fill="none" />
        <path d={buildLinePath(values.map((entry) => ({ value: entry[leftKey] })))} stroke={leftColor} strokeWidth="4" fill="none" />
        <path d={buildLinePath(values.map((entry) => ({ value: entry[rightKey] })))} stroke={rightColor} strokeWidth="4" fill="none" />
      </svg>
      <div className="chart-x-axis">
        {values.map((entry) => (
          <span key={entry.label}>{entry.label}</span>
        ))}
      </div>
      <div className="manager-inline-actions">
        <span className="manager-chip" style={{ background: leftColor, color: "white" }}>User</span>
        <span className="manager-chip" style={{ background: rightColor, color: "white" }}>Team</span>
      </div>
      <div className="chart-summary-row">
        <strong>{buildRangeLabel(values)}</strong>
        <span>User {leftAverage}</span>
        <span>Team {rightAverage}</span>
      </div>
    </div>
  );
}

function PromoterBarChart({
  values,
}: {
  values: DashboardSentimentPoint[];
}) {
  const max = Math.max(...values.flatMap((entry) => [entry.promoters, entry.detractors]), 6);
  const ticks = [max, Math.ceil(max * 0.5), 0, -Math.ceil(max * 0.5), -max];
  const totalPromoters = values.reduce((sum, entry) => sum + entry.promoters, 0);
  const totalDetractors = values.reduce((sum, entry) => sum + entry.detractors, 0);
  const promoterScore = totalPromoters + totalDetractors > 0
    ? Math.round((totalPromoters / (totalPromoters + totalDetractors)) * 100)
    : 0;

  return (
    <div className="bar-chart-shell bar-chart-shell-sentiment">
      <div className="promoter-score-badge">
        <span className="muted">Overall promoter score</span>
        <strong>{promoterScore}%</strong>
      </div>
      <div className="bar-chart-grid">
        <div className="bar-chart-y-axis">
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <div className="bar-chart-plot">
          <div className="bar-chart-lines bar-chart-lines-sentiment">
            {ticks.map((tick) => (
              <span key={tick} className={tick === 0 ? "bar-chart-baseline" : ""} />
            ))}
          </div>
          <div className="bar-chart-columns bar-chart-columns-sentiment">
            {values.map((entry) => (
              <div key={entry.label} className="bar-chart-column bar-chart-column-sentiment">
                <div className="bar-chart-sentiment-bars">
                  <span
                    className="bar-chart-bar bar-chart-bar-positive"
                    style={{ height: `${Math.max((entry.promoters / max) * 48, 6)}%` }}
                    title={`${entry.label}: ${entry.promoters} promoters`}
                  />
                  <span
                    className="bar-chart-bar bar-chart-bar-negative"
                    style={{ height: `${Math.max((entry.detractors / max) * 48, 6)}%` }}
                    title={`${entry.label}: ${entry.detractors} detractors`}
                  />
                </div>
                <strong>{entry.label}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="manager-inline-actions">
        <span className="manager-chip" style={{ background: "color-mix(in srgb, var(--success) 14%, var(--panel) 86%)", color: "var(--success)" }}>
          Promoters above zero
        </span>
        <span className="manager-chip" style={{ background: "color-mix(in srgb, var(--danger) 12%, var(--panel) 88%)", color: "var(--danger)" }}>
          Detractors below zero
        </span>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [thresholds, setThresholds] = useState<ManagerThresholds | null>(null);
  const [uploadRecords, setUploadRecords] = useState<UploadReviewRecord[]>([]);
  const [analyticsConfig, setAnalyticsConfig] = useState<DashboardAnalyticsConfig | null>(null);
  const [reminderNotes, setReminderNotes] = useState<DashboardReminderNote[]>([]);
  const [comparisonSeries, setComparisonSeries] = useState<DashboardComparisonPoint[]>([]);
  const [sentimentSeries, setSentimentSeries] = useState<DashboardSentimentPoint[]>([]);
  const [dashboardLayout, setDashboardLayout] = useState<UserDashboardLayout | null>(null);
  const [qualityRange, setQualityRange] = useState<3 | 6 | 12>(6);
  const [layoutEditMode, setLayoutEditMode] = useState(false);
  const [draggedToolId, setDraggedToolId] = useState<DashboardToolId | null>(null);
  const [sessionUserId, setSessionUserId] = useState(getWorkspaceSession().userId);

  function refreshDashboard(userId = getWorkspaceSession().userId) {
    return getDashboardPayload(userId).then((payload) => {
      setClaims(payload.claims);
      setThresholds(payload.thresholds);
      setUploadRecords(payload.uploadRecords);
      setAnalyticsConfig(payload.analyticsConfig);
      setReminderNotes(payload.reminderNotes);
      setComparisonSeries(payload.comparisonSeries);
      setSentimentSeries(payload.sentimentSeries);
      setDashboardLayout(payload.userDashboardLayout);
    });
  }

  useEffect(() => {
    void refreshDashboard();
    const handleReset = () => {
      void refreshDashboard();
    };
    window.addEventListener(SANDBOX_DATA_RESET_EVENT, handleReset);
    return () => window.removeEventListener(SANDBOX_DATA_RESET_EVENT, handleReset);
  }, []);

  useEffect(() => {
    const eventName = getWorkspaceSessionEventName();
    const syncSession = () => {
      const session = getWorkspaceSession();
      setSessionUserId(session.userId);
      void refreshDashboard(session.userId);
    };
    window.addEventListener(eventName, syncSession);
    return () => window.removeEventListener(eventName, syncSession);
  }, []);

  const filteredComparisonSeries = useMemo(() => comparisonSeries.slice(-4), [comparisonSeries]);
  const uploadSummary = useMemo(() => analyzeUploadRecords(uploadRecords), [uploadRecords]);
  const customerVoiceMix = useMemo(() => categorizeCustomerVoice(uploadRecords), [uploadRecords]);
  const detractorCloud = useMemo(
    () => buildCommentCloud(uploadRecords.filter((record) => record.npsScore >= 0 && record.npsScore <= 6).map((record) => record.customerComment), 16),
    [uploadRecords],
  );
  const promoterCloud = useMemo(
    () => buildCommentCloud(uploadRecords.filter((record) => record.npsScore >= 9).map((record) => record.customerComment), 16),
    [uploadRecords],
  );
  const positiveCustomerCloud = useMemo(
    () => buildCommentCloud(uploadRecords.filter((record) => record.npsScore >= 7).map((record) => record.customerComment), 16),
    [uploadRecords],
  );
  const negativeManagerCloud = useMemo(
    () =>
      buildCommentCloud(
        uploadRecords.filter((record) => record.qualityScore < 85).map((record) => record.managerComment),
        16,
      ),
    [uploadRecords],
  );
  const customerVoiceNote = useMemo(
    () => reminderNotes.find((note) => note.id === "customer-voice-note")?.body ?? "Managers can publish a customer voice coaching note from the Manager page when trend context needs more explanation.",
    [reminderNotes],
  );

  const stageCounts = useMemo(() => {
    const values = claims.reduce(
      (accumulator, claim) => {
        const tone = thresholds ? getNoticeOfLossStage(claim, thresholds) : getCompletionStage(computeClaimProgress(claim));
        accumulator[tone] += 1;
        return accumulator;
      },
      { red: 0, yellow: 0, green: 0 },
    );
    const total = values.red + values.yellow + values.green || 1;
    return [
      { label: "Needs Support", value: values.red, percent: Math.round((values.red / total) * 100), color: "#7b1e2b" },
      { label: "In Motion", value: values.yellow, percent: Math.round((values.yellow / total) * 100), color: "#b7791f" },
      { label: "On Track", value: values.green, percent: Math.round((values.green / total) * 100), color: "#157347" },
    ];
  }, [claims, thresholds]);

  const openActionPlans = useMemo(
    () => claims.flatMap((claim) => claim.actionItems.filter((item) => !item.completed)).length,
    [claims],
  );
  const completedActionPlans = useMemo(
    () => claims.flatMap((claim) => claim.actionItems.filter((item) => item.completed)).length,
    [claims],
  );
  const starredClaims = useMemo(() => claims.filter((claim) => claim.starred).slice(0, 4), [claims]);

  if (!thresholds || !analyticsConfig || !dashboardLayout) {
    return <section className="page"><div className="panel">Loading dashboard...</div></section>;
  }

  const metrics = buildDashboardMetrics(claims, thresholds);
  const troubleClaims = claims.filter((claim) => {
    const start = claim.assignmentDate || claim.notificationDate || claim.lossDate;
    const contactTone = getMetricTone(daysBetween(start, claim.contactDate), thresholds.contact.green, thresholds.contact.yellow);
    const inspectionTone = getMetricTone(daysBetween(start, claim.inspectionDate), thresholds.inspection.green, thresholds.inspection.yellow);
    const paymentTone = getMetricTone(daysBetween(start, claim.paymentDate), thresholds.payment.green, thresholds.payment.yellow);
    return contactTone === "bad" || inspectionTone === "bad" || paymentTone === "bad";
  });
  const actionPlanMix = [
    { label: "Open Plans", value: openActionPlans, color: "#b7791f" },
    { label: "Completed", value: completedActionPlans, color: "#157347" },
  ];

  const remindersWidget = analyticsConfig.widgets.find((widget) => widget.id === "quality-driver-mix" && widget.enabled);
  const customerVoiceWidget = analyticsConfig.widgets.find((widget) => widget.id === "customer-voice-mix" && widget.enabled);
  const visibleTools = dashboardLayout.tools.filter((tool) => tool.visible);
  const claimsHealthBar = [
    stageCounts[2],
    stageCounts[1],
    stageCounts[0],
  ];
  const overallClaimsTone = getOverallClaimsTone(stageCounts);

  async function saveLayout(nextLayout: UserDashboardLayout) {
    setDashboardLayout(nextLayout);
    const saved = await updateUserDashboardLayout(sessionUserId, nextLayout);
    setDashboardLayout(saved);
  }

  async function handleToggleTool(toolId: DashboardToolId) {
    if (!dashboardLayout) return;
    const visibleCount = dashboardLayout.tools.filter((tool) => tool.visible).length;
    const next = {
      ...dashboardLayout,
      tools: dashboardLayout.tools.map((tool) =>
        tool.id === toolId
          ? { ...tool, visible: tool.visible ? visibleCount > 1 ? false : true : true }
          : tool,
      ),
    };
    await saveLayout(next);
  }

  async function handleResetLayout() {
    const next = await resetUserDashboardLayout(sessionUserId);
    setDashboardLayout(next);
    setLayoutEditMode(false);
  }

  async function handleReorder(targetId: DashboardToolId) {
    if (!dashboardLayout) return;
    if (!draggedToolId || draggedToolId === targetId) return;
    const tools = [...dashboardLayout.tools];
    const draggedIndex = tools.findIndex((tool) => tool.id === draggedToolId);
    const targetIndex = tools.findIndex((tool) => tool.id === targetId);
    if (draggedIndex === -1 || targetIndex === -1) return;
    const [moved] = tools.splice(draggedIndex, 1);
    tools.splice(targetIndex, 0, moved);
    await saveLayout({ ...dashboardLayout, tools });
  }

  function renderAnalyticsWidget(widgetId: DashboardWidgetId, chartType: DashboardWidgetChartType) {
    if (widgetId === "quality-driver-mix") {
      return (
        <div className="list">
          {reminderNotes.length ? reminderNotes.map((note) => (
            <div key={note.id} className="history-row dashboard-reminder-card">
              <div className="prominent-row">
                <strong>{note.title}</strong>
                <span className={`metric-pill metric-pill-${note.cadence === "weekly" ? "yellow" : "blue"}`}>{note.cadence}</span>
              </div>
              <div style={{ marginTop: 8 }}>{note.body}</div>
              <div className="muted" style={{ marginTop: 8 }}>Updated {new Date(note.updatedAt).toLocaleDateString()}</div>
            </div>
          )) : <div className="history-row">No manager reminders are published yet.</div>}
        </div>
      );
    }

    return (
      <div className="page-grid">
        <DistributionChart type={chartType} items={customerVoiceMix} />
        <div className="history-row">{customerVoiceNote}</div>
      </div>
    );
  }

  function renderTool(toolId: DashboardToolId) {
    switch (toolId) {
      case "operational-snapshot":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Operational Snapshot</h3>
            <div className="page-grid four-col dashboard-stats">
              <StatCard label="Open Claims" value={metrics.openClaims} foot="Claims still in active handling" />
              <StatCard label="Average Progress" value={`${metrics.avgProgress}%`} foot="Checklist completion average" />
              <StatCard label="Starred Claims" value={metrics.starredClaims} foot="Quick-return files" />
              <StatCard label="Featured Claims" value={metrics.featuredClaims} foot="Manager-selected examples" />
            </div>
          </>
        );
      case "user-vs-team":
        return (
          <>
            <div className="section-heading">
              <div>
                <h3 style={{ margin: 0 }}>User Vs Team</h3>
                <div className="muted" style={{ marginTop: 6 }}>Managers shape the benchmark; reps use it as context, not pressure.</div>
              </div>
            </div>
            <div className="page-grid" style={{ marginTop: 14 }}>
              <div className="manager-inline-actions">
                {[3, 6, 12].map((range) => (
                  <button
                    key={range}
                    type="button"
                    className={`filter-chip ${qualityRange === range ? "active" : ""}`}
                    onClick={() => setQualityRange(range as 3 | 6 | 12)}
                  >
                    {range} months
                  </button>
                ))}
              </div>
              <div className="page-grid two-col">
                <ComparisonLineChart
                  title="Time to pay"
                  values={filteredComparisonSeries}
                  leftKey="userTimeToPay"
                  rightKey="teamTimeToPay"
                  leftColor="var(--danger)"
                  rightColor="var(--success)"
                />
                <ComparisonLineChart
                  title="Quality trend"
                  values={filteredComparisonSeries}
                  leftKey="userQuality"
                  rightKey="teamQuality"
                  leftColor="var(--danger)"
                  rightColor="var(--success)"
                />
              </div>
            </div>
          </>
        );
      case "team-reminders":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Team Reminders</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>Manager-published weekly and monthly notes that help shape handling consistency.</div>
            {remindersWidget ? renderAnalyticsWidget(remindersWidget.id, remindersWidget.chartType) : <div className="history-row">Manager reminders are not enabled right now.</div>}
          </>
        );
      case "customer-voice":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Customer Voice Mix</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>A compact read of the main customer experience themes coming from uploaded survey comments.</div>
            {customerVoiceWidget ? renderAnalyticsWidget(customerVoiceWidget.id, customerVoiceWidget.chartType) : <div className="history-row">Customer voice mix is not enabled right now.</div>}
          </>
        );
      case "starred-claims":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Starred Claims</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>Quick-return files with the latest action-plan context so reps can restart work without re-reading the whole file.</div>
            <div className="list">
              {starredClaims.map((claim) => (
                <button className="card claim-card-button muted-priority-card muted-priority-card-yellow" key={claim.id} onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                  <div className="section-heading">
                    <strong>{claim.insuredName}</strong>
                    <span className="star-chip active">{"\u2605"}</span>
                  </div>
                  <div className="muted" style={{ marginTop: 6 }}>{claim.claimNumber} | {claim.lossType.toUpperCase()}</div>
                  <div className="muted" style={{ marginTop: 8 }}>{getLatestActionPlanPreview(claim)}</div>
                </button>
              ))}
            </div>
          </>
        );
      case "needs-review":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Needs Review</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>Files missing timing targets surface here first so the next best action is obvious and supportive instead of punitive.</div>
            <div className="list">
              {troubleClaims.map((claim) => (
                <button className="card claim-card-button muted-priority-card muted-priority-card-red" key={claim.id} onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                  <strong>{claim.insuredName}</strong>
                  <div className="muted" style={{ marginTop: 6 }}>
                    {claim.claimNumber} | {claim.lossType.toUpperCase()} | {computeClaimProgress(claim)}% progress
                  </div>
                  <div className="muted" style={{ marginTop: 8 }}>{claim.nextAction}</div>
                </button>
              ))}
            </div>
          </>
        );
      case "claim-stage-mix":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Claim Stage Mix</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>A compact view of on-track, in-motion, and needs-support inventory.</div>
            <DistributionChart
              type="pie"
              items={stageCounts.map((item) => ({
                label: item.label,
                value: item.value,
                color: item.color,
              }))}
            />
          </>
        );
      case "promoter-trend":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Promoter Trend</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>Promoters rise above the line and detractors fall below it across the last six tracked months.</div>
            {sentimentSeries.length ? (
              <PromoterBarChart values={sentimentSeries.slice(-6)} />
            ) : (
              <div className="history-row">No promoter or detractor pulse data is available yet for this view.</div>
            )}
          </>
        );
      case "language-signals":
        return (
          <>
            <div className="section-heading">
              <div>
                <h3 style={{ margin: 0 }}>Language Signals</h3>
                <div className="muted" style={{ marginTop: 6 }}>Manager-uploaded comments stay at the bottom as supporting context after the rep has already seen priorities and live files.</div>
              </div>
            </div>
            <div className="page-grid two-col" style={{ marginTop: 14 }}>
              <div className="card">
                <strong>Positive customer feedback</strong>
                <div className="word-cloud word-cloud-expanded word-cloud-positive">
                  {positiveCustomerCloud.map((word, index) => (
                    <span key={word.label} style={{ fontSize: `${0.56 + word.count * 0.09}rem`, color: getWordCloudColor(index), transform: `rotate(${index % 4 === 0 ? -3 : index % 5 === 0 ? 2 : 0}deg)` }}>
                      {word.label}
                    </span>
                  ))}
                </div>
              </div>
              <div className="card">
                <strong>Promoter language cloud</strong>
                <div className="word-cloud word-cloud-expanded word-cloud-positive">
                  {promoterCloud.map((word, index) => (
                    <span key={word.label} style={{ fontSize: `${0.6 + word.count * 0.09}rem`, color: getWordCloudColor(index + 4), transform: `rotate(${index % 3 === 0 ? -4 : index % 4 === 0 ? 3 : 0}deg)` }}>
                      {word.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="page-grid two-col" style={{ marginTop: 14 }}>
              <div className="card">
                <strong>Negative manager feedback</strong>
                <div className="word-cloud word-cloud-expanded word-cloud-muted">
                  {negativeManagerCloud.map((word, index) => (
                    <span key={word.label} style={{ fontSize: `${0.56 + word.count * 0.09}rem`, color: `hsl(222 10% ${54 - (index % 6) * 5}%)`, transform: `rotate(${index % 3 === 0 ? 2 : index % 4 === 0 ? -2 : 0}deg)` }}>
                      {word.label}
                    </span>
                  ))}
                </div>
              </div>
              <div className="card">
                <strong>Detractor language cloud</strong>
                <div className="word-cloud word-cloud-expanded word-cloud-muted">
                  {detractorCloud.map((word, index) => (
                    <span key={word.label} style={{ fontSize: `${0.6 + word.count * 0.09}rem`, color: `hsl(222 8% ${48 - (index % 6) * 4}%)`, transform: `rotate(${index % 3 === 0 ? 3 : index % 4 === 0 ? -3 : 0}deg)` }}>
                      {word.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </>
        );
      default:
        return null;
    }
  }

  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Dashboard Module"
        title="Claims Operations Dashboard"
        description="Refocused around live claim execution, outstanding follow-up, risk exposure, and manager-driven analytics from monthly review uploads."
      />

      <div className={`panel claims-health-panel claims-health-panel-${overallClaimsTone}`}>
        <div className="section-heading">
          <div>
            <h3 style={{ margin: 0 }}>Overall Claims Health</h3>
            <div className="muted" style={{ marginTop: 6 }}>
              Every open file rolls into one shared status language: green is on track, yellow needs attention soon, and red needs support now.
            </div>
          </div>
          <strong>{claims.length} active claims</strong>
        </div>
        <div className="claims-health-bar" aria-label="Overall claims progress bar">
          {claimsHealthBar.map((item) => (
            <div
              key={item.label}
              className={`claims-health-segment claims-health-segment-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              style={{ width: `${Math.max(item.percent, item.value > 0 ? 6 : 0)}%` }}
              title={`${item.label}: ${item.value} claims`}
            />
          ))}
        </div>
        <div className="claims-health-legend">
          {claimsHealthBar.map((item) => (
            <div key={item.label} className="claims-health-pill">
              <span className="claims-health-dot" style={{ background: item.color }} />
              <strong>{item.label}</strong>
              <span>{item.value} claims</span>
              <span>{item.percent}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel dashboard-layout-panel">
        <div className="section-heading">
          <div>
            <h3 style={{ margin: 0 }}>My Dashboard</h3>
            <div className="muted" style={{ marginTop: 6 }}>Reorder tools for your flow without changing the manager-owned metrics and inputs behind them.</div>
          </div>
          <div className="manager-inline-actions">
            <button type="button" className={`ghost-button ${layoutEditMode ? "active" : ""}`} onClick={() => setLayoutEditMode((current) => !current)}>
              {layoutEditMode ? "Done" : "Customize layout"}
            </button>
            {layoutEditMode ? <button type="button" className="ghost-button" onClick={() => void handleResetLayout()}>Reset</button> : null}
          </div>
        </div>
        {layoutEditMode ? (
          <div className="dashboard-layout-controls">
            {dashboardLayout.tools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                className={`dashboard-tool-chip ${tool.visible ? "active" : ""}`}
                onClick={() => void handleToggleTool(tool.id)}
              >
                {tool.visible ? "Hide" : "Show"} {tool.title}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="dashboard-layout-grid">
        {visibleTools.map((tool) => (
          <section
            key={tool.id}
            className={`panel dashboard-tool-shell ${tool.size === "full" ? "dashboard-tool-shell-full" : "dashboard-tool-shell-half"}`}
            draggable={layoutEditMode}
            onDragStart={() => setDraggedToolId(tool.id)}
            onDragOver={(event) => {
              if (layoutEditMode) event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              void handleReorder(tool.id);
              setDraggedToolId(null);
            }}
            onDragEnd={() => setDraggedToolId(null)}
          >
            {layoutEditMode ? (
              <div className="dashboard-tool-toolbar">
                <span className="dashboard-tool-handle">Drag</span>
                <button type="button" className="ghost-button" onClick={() => void handleToggleTool(tool.id)}>Hide</button>
              </div>
            ) : null}
            {renderTool(tool.id)}
          </section>
        ))}
      </div>
    </section>
  );
}
