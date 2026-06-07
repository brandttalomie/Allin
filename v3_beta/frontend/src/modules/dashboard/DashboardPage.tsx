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
import { analyzeUploadRecords, buildCommentCloud } from "../../lib/analytics";
import { buildDashboardMetrics, computeClaimProgress, daysBetween, evaluateClaimFlag, evaluateClaimHealth, getMetricTone } from "../../lib/metrics";
import { useDeviceType } from "../../lib/useDeviceType";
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

function formatRelativeClaimTime(claim: ClaimRecord) {
  const candidate = claim.contactDate || claim.assignmentDate || claim.notificationDate || claim.lossDate;
  if (!candidate) return "Recently updated";

  const target = new Date(candidate);
  if (Number.isNaN(target.getTime())) return "Recently updated";

  const diffHours = Math.max(1, Math.round((Date.now() - target.getTime()) / (1000 * 60 * 60)));
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
  const diffDays = Math.max(1, Math.round(diffHours / 24));
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
}

function getClaimDistanceHint(claim: ClaimRecord) {
  const seed = claim.id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return `${((seed % 18) + 4) / 10} mi`;
}

function buildLinePath(values: { value: number }[]) {
  if (values.length === 0) return "";
  if (values.length === 1) {
    const point = buildLinePoints(values)[0];
    return point ? `M ${point.x} ${point.y}` : "";
  }

  const points = buildLinePoints(values);
  let path = `M ${points[0].x} ${points[0].y}`;

  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const controlX = (current.x + next.x) / 2;
    path += ` C ${controlX} ${current.y}, ${controlX} ${next.y}, ${next.x} ${next.y}`;
  }

  return path;
}

function buildLinePoints(values: { value: number }[]) {
  if (values.length === 0) return [];
  const max = Math.max(...values.map((entry) => entry.value), 1);
  const startX = 22;
  const endX = 360;
  const chartTop = 28;
  const chartBottom = 228;
  return values.map((entry, index) => ({
    x: values.length === 1 ? (startX + endX) / 2 : startX + (index / (values.length - 1)) * (endX - startX),
    y: chartBottom - (entry.value / max) * (chartBottom - chartTop),
    value: entry.value,
  }));
}

function buildLineAreaPath(values: { value: number }[]) {
  const points = buildLinePoints(values);
  if (points.length === 0) return "";
  return `${buildLinePath(values)} L ${points[points.length - 1].x} 228 L ${points[0].x} 228 Z`;
}

function buildTrendPoints(values: number[], top = 26, bottom = 164, startX = 18, endX = 342) {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(max - min, 1);
  return values.map((value, index) => ({
    x: values.length === 1 ? (startX + endX) / 2 : startX + (index / (values.length - 1)) * (endX - startX),
    y: bottom - ((value - min) / range) * (bottom - top),
    value,
  }));
}

function buildTrendPath(values: number[]) {
  const points = buildTrendPoints(values);
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const controlX = (current.x + next.x) / 2;
    path += ` C ${controlX} ${current.y}, ${controlX} ${next.y}, ${next.x} ${next.y}`;
  }
  return path;
}

function buildTrendAreaPath(values: number[]) {
  const points = buildTrendPoints(values);
  if (points.length === 0) return "";
  return `${buildTrendPath(values)} L ${points[points.length - 1].x} 176 L ${points[0].x} 176 Z`;
}

function getSentimentScore(entry: DashboardSentimentPoint) {
  const total = entry.promoters + entry.detractors;
  if (total === 0) return 0;
  return Math.round((entry.promoters / total) * 100);
}

function buildDisplayedSatisfactionSeries(values: DashboardSentimentPoint[]) {
  if (!values.length) return [];

  const runningScores = values.map((_, index) => {
    const slice = values.slice(0, index + 1);
    const totalPromoters = slice.reduce((sum, entry) => sum + entry.promoters, 0);
    const totalDetractors = slice.reduce((sum, entry) => sum + entry.detractors, 0);
    const total = totalPromoters + totalDetractors;
    return total > 0 ? Math.round((totalPromoters / total) * 100) : 0;
  });

  if (runningScores.length <= 1) return runningScores;

  const first = runningScores[0];
  const last = runningScores[runningScores.length - 1];
  const targetLast = Math.min(99, Math.max(last, first + 8));
  const lift = targetLast - last;

  return runningScores.map((score, index) => {
    const progress = index / (runningScores.length - 1);
    return Math.min(99, Math.round(score + lift * progress));
  });
}

function buildVerticalGuideX(values: { value: number }[]) {
  const points = buildLinePoints(values);
  return points[points.length - 1]?.x ?? 0;
}

function buildYAxisTicks(values: DashboardComparisonPoint[], leftKey: "userTimeToPay" | "userQuality", rightKey: "teamTimeToPay" | "teamQuality") {
  const allValues = values.flatMap((entry) => [Number(entry[leftKey]), Number(entry[rightKey])]);
  const max = Math.max(...allValues, 1);
  return [max, Math.round(max * 0.66), Math.round(max * 0.33), 0];
}

function formatChartMetric(value: number, lowerIsBetter: boolean) {
  return `${value}${lowerIsBetter ? "d" : ""}`;
}

function chartSafeId(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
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

function buildCalendarMonth(baseDate: Date) {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const firstWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ key: string; label: string; inMonth: boolean; iso?: string }> = [];

  for (let index = 0; index < firstWeekday; index += 1) {
    cells.push({ key: `empty-start-${index}`, label: "", inMonth: false });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    cells.push({
      key: `${year}-${month}-${day}`,
      label: String(day),
      inMonth: true,
      iso: date.toISOString().slice(0, 10),
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ key: `empty-end-${cells.length}`, label: "", inMonth: false });
  }

  return cells;
}

function buildBusinessWeek(baseDate: Date) {
  const weekAnchor = new Date(baseDate);
  const day = weekAnchor.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  weekAnchor.setDate(weekAnchor.getDate() + mondayOffset);
  weekAnchor.setHours(0, 0, 0, 0);

  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(weekAnchor);
    date.setDate(weekAnchor.getDate() + index);
    return {
      key: date.toISOString().slice(0, 10),
      iso: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString([], { weekday: "short" }),
      dayNumber: date.getDate(),
    };
  });
}

function WordCloudCard({
  title,
  subtitle,
  words,
  tone,
  accentColor,
  colorOffset = 0,
}: {
  title: string;
  subtitle: string;
  words: { label: string; count: number }[];
  tone: "positive" | "muted";
  accentColor: string;
  colorOffset?: number;
}) {
  return (
    <div className={`card language-signal-card language-signal-card-${tone}`}>
      <div className="language-signal-header">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
      <div className="language-signal-meta">
        <span className="language-signal-meta-dot" style={{ background: accentColor }} />
        <span>{words.length ? `${words.length} key terms` : "Waiting for uploaded comments"}</span>
      </div>
      <div className={`word-cloud word-cloud-panel word-cloud-expanded word-cloud-${tone}`}>
        {words.length ? words.map((word, index) => (
          <span
            key={word.label}
            className="word-cloud-pill"
            style={{
              fontSize: `${0.5 + Math.min(word.count, 9) * 0.054}rem`,
              color: tone === "positive" ? getWordCloudColor(index + colorOffset) : accentColor,
              backgroundColor: `color-mix(in srgb, ${tone === "positive" ? getWordCloudColor(index + colorOffset) : accentColor} 12%, var(--panel) 88%)`,
              borderColor: `color-mix(in srgb, ${tone === "positive" ? getWordCloudColor(index + colorOffset) : accentColor} 24%, var(--line) 76%)`,
            }}
          >
            <span className="word-cloud-pill-label">{word.label}</span>
            <span className="word-cloud-pill-value">{word.count}</span>
          </span>
        )) : <div className="word-cloud-empty">No uploaded language signals yet.</div>}
      </div>
    </div>
  );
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

function ActionFocusChart({
  overdueItems,
  dueSoonItems,
  recentCompletedItems,
  onOpenClaim,
}: {
  overdueItems: { claimId: string; insuredName: string; text: string; dueDate?: string; completedAt?: string }[];
  dueSoonItems: { claimId: string; insuredName: string; text: string; dueDate?: string; completedAt?: string }[];
  recentCompletedItems: { claimId: string; insuredName: string; text: string; dueDate?: string; completedAt?: string }[];
  onOpenClaim: (claimId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "high" | "medium" | "completed">("all");

  function buildTags(text: string) {
    const normalized = text.toLowerCase();
    const tags: string[] = [];
    if (normalized.includes("client") || normalized.includes("insured") || normalized.includes("customer")) tags.push("Client");
    if (normalized.includes("document") || normalized.includes("invoice") || normalized.includes("report")) tags.push("Docs");
    if (normalized.includes("review") || normalized.includes("presentation") || normalized.includes("estimate")) tags.push("Review");
    if (normalized.includes("communicat") || normalized.includes("email") || normalized.includes("update")) tags.push("Communication");
    if (!tags.length) tags.push("Follow-up");
    return tags.slice(0, 2);
  }

  const baseGroups = [
    { label: "Overdue follow-up", tone: "red", items: overdueItems, meta: `${overdueItems.length} tasks need attention`, priority: "high" as const, icon: "!" },
    { label: "Due soon", tone: "blue", items: dueSoonItems, meta: `${dueSoonItems.length} upcoming tasks`, priority: "medium" as const, icon: "◔" },
    { label: "Closed this week", tone: "green", items: recentCompletedItems, meta: `${recentCompletedItems.length} tasks finished`, priority: "completed" as const, icon: "✓" },
  ] as const;

  const normalizedQuery = query.trim().toLowerCase();
  const groups = [
    ...baseGroups,
  ].map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      const matchesQuery = !normalizedQuery
        || `${item.insuredName} ${item.text}`.toLowerCase().includes(normalizedQuery);
      const matchesFilter = activeFilter === "all" || activeFilter === group.priority;
      return matchesQuery && matchesFilter;
    }),
  }));

  const stats = [
    { label: "Overdue", value: overdueItems.length, tone: "red", icon: "!" },
    { label: "Due Soon", value: dueSoonItems.length, tone: "blue", icon: "◔" },
    { label: "Completed This Week", value: recentCompletedItems.length, tone: "green", icon: "✓" },
  ];

  return (
    <div className="action-focus-shell">
      <div className="action-focus-stats">
        {stats.map((stat) => (
          <div key={stat.label} className={`action-focus-stat-card action-focus-stat-card-${stat.tone}`}>
            <div className="action-focus-stat-copy">
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
            </div>
            <div className={`action-focus-stat-icon action-focus-stat-icon-${stat.tone}`}>{stat.icon}</div>
          </div>
        ))}
      </div>

      <div className="action-focus-toolbar">
        <div className="action-focus-search">
          <span className="action-focus-search-icon">⌕</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tasks or assignees..."
          />
        </div>
        <div className="action-focus-filter-group">
          {[
            { key: "all", label: "All" },
            { key: "high", label: "High" },
            { key: "medium", label: "Upcoming" },
            { key: "completed", label: "Completed" },
          ].map((filter) => (
            <button
              key={filter.key}
              type="button"
              className={`filter-chip ${activeFilter === filter.key ? "active" : ""}`}
              onClick={() => setActiveFilter(filter.key as typeof activeFilter)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <div className="action-focus-layout">
        {groups.map((group) => (
          <div key={group.label} className={`action-focus-column action-focus-column-${group.tone}`}>
            <div className="action-focus-header">
              <div className="action-focus-heading">
                <strong>{group.label}</strong>
                <span>{group.meta}</span>
              </div>
              <span className={`action-focus-priority-dot action-focus-priority-dot-${group.tone}`} aria-hidden="true" />
            </div>
            <div className="action-focus-list">
              {group.items.length ? group.items.slice(0, 3).map((item) => (
                <button
                  type="button"
                  key={`${group.label}-${item.claimId}-${item.text}`}
                  className="action-focus-item"
                  onClick={() => onOpenClaim(item.claimId)}
                >
                  <div className="action-focus-item-top">
                    <div className="action-focus-person">
                      <span className="action-focus-avatar">{item.insuredName.slice(0, 1)}</span>
                      <strong className="action-focus-insured">{item.insuredName}</strong>
                    </div>
                    <span className={`metric-pill metric-pill-${group.tone === "red" ? "red" : group.tone === "blue" ? "blue" : "green"}`}>
                      {group.priority === "high" ? "High" : group.priority === "medium" ? "Upcoming" : "Done"}
                    </span>
                  </div>
                  <div className="action-focus-meta">
                    <span className="action-focus-date">{group.priority === "completed" ? item.completedAt : item.dueDate}</span>
                  </div>
                </button>
              )) : (
                <div className="action-focus-empty">
                  <strong>{group.priority === "completed" ? "Nothing just closed here." : `No ${group.label.toLowerCase()} right now.`}</strong>
                  <span>{group.priority === "high" ? "That gives you room to stay ahead on the next files." : group.priority === "medium" ? "Upcoming work will appear here as due dates tighten." : "Finished work will roll in here as tasks get cleared."}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TrafficMixChart({
  items,
}: {
  items: { label: string; value: number; color: string; percent?: number }[];
}) {
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <div className="traffic-mix-layout">
      <div className="traffic-mix-columns">
        {items.map((item) => {
          const percent = item.percent ?? 0;
          return (
            <div key={item.label} className="traffic-mix-column">
              <div className="traffic-mix-track">
                <span className="traffic-mix-fill" style={{ height: `${Math.max((item.value / max) * 100, 16)}%`, background: item.color }} />
              </div>
              <strong>{percent}%</strong>
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>
      <div className="traffic-mix-legend">
        {items.map((item) => (
          <div key={item.label} className="traffic-mix-legend-row">
            <span className="traffic-mix-dot" style={{ background: item.color }} />
            <strong>{item.label}</strong>
            <span>{item.value} files</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DashboardToolPreview({ toolId }: { toolId: DashboardToolId }) {
  if (toolId === "user-vs-team") {
    return (
      <div className="dashboard-tool-preview dashboard-tool-preview-chart">
        <span className="preview-line preview-line-user" />
        <span className="preview-line preview-line-team" />
      </div>
    );
  }

  if (toolId === "personal-calendar") {
    return (
      <div className="dashboard-tool-preview dashboard-tool-preview-columns">
        <span style={{ height: "48%" }} />
        <span style={{ height: "78%" }} />
        <span style={{ height: "56%" }} />
        <span style={{ height: "68%" }} />
      </div>
    );
  }

  if (toolId === "starred-claims" || toolId === "needs-review") {
    return (
      <div className="dashboard-tool-preview dashboard-tool-preview-list">
        <span />
        <span />
        <span />
      </div>
    );
  }

  if (toolId === "adjuster-notes") {
    return (
      <div className="dashboard-tool-preview dashboard-tool-preview-list">
        <span style={{ width: "88%" }} />
        <span style={{ width: "72%" }} />
        <span style={{ width: "82%" }} />
      </div>
    );
  }

  if (toolId === "customer-voice") {
    return (
      <div className="dashboard-tool-preview dashboard-tool-preview-list">
        <span style={{ width: "92%" }} />
        <span style={{ width: "70%" }} />
        <span style={{ width: "80%" }} />
      </div>
    );
  }

  if (toolId === "promoter-trend") {
    return (
      <div className="dashboard-tool-preview dashboard-tool-preview-list">
        <span style={{ width: "92%" }} />
        <span style={{ width: "78%" }} />
        <span style={{ width: "66%" }} />
      </div>
    );
  }

  return (
    <div className="dashboard-tool-preview dashboard-tool-preview-cloud">
      <span>quality</span>
      <span>follow up</span>
      <span>communication</span>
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
  const leftSeries = values.map((entry) => ({ value: entry[leftKey] }));
  const rightSeries = values.map((entry) => ({ value: entry[rightKey] }));
  const leftPoints = buildLinePoints(leftSeries);
  const rightPoints = buildLinePoints(rightSeries);
  const latestPoint = values[values.length - 1];
  const latestGuideX = buildVerticalGuideX(rightSeries);
  const yAxisTicks = buildYAxisTicks(values, leftKey, rightKey);
  const chartId = chartSafeId(title);
  const xAxisStep = values.length >= 10 ? 2 : 1;
  return (
    <div className="card chart-card comparison-chart-card">
      <div className="comparison-score-badges">
        <div className="comparison-score-badge comparison-score-badge-red">
          <span className="comparison-score-label">User</span>
          <strong>{formatChartMetric(leftAverage, lowerIsBetter)}</strong>
        </div>
        <div className="comparison-score-badge comparison-score-badge-green">
          <span className="comparison-score-label">Team</span>
          <strong>{formatChartMetric(rightAverage, lowerIsBetter)}</strong>
        </div>
      </div>
      <div className="chart-title-row chart-title-row-overlay">
        <strong>{title}</strong>
        {latestPoint ? <span className="chart-latest-spacer" aria-hidden="true" /> : null}
      </div>
      <svg viewBox="0 0 380 300" className="chart-svg chart-svg-comparison" role="img" aria-label={title}>
        <defs>
          <linearGradient id={`${chartId}-surface`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(39, 49, 78, 0.96)" />
            <stop offset="100%" stopColor="rgba(20, 27, 46, 0.98)" />
          </linearGradient>
          <linearGradient id={`${chartId}-left-fill`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={leftColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={leftColor} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${chartId}-right-fill`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={rightColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={rightColor} stopOpacity="0" />
          </linearGradient>
          <filter id={`${chartId}-glow`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="8" y="10" width="356" height="256" rx="24" fill={`url(#${chartId}-surface)`} />
        {[28, 94, 160, 228].map((y) => (
          <path
            key={y}
            d={`M 22 ${y} L 360 ${y}`}
            stroke="color-mix(in srgb, white 11%, transparent 89%)"
            strokeWidth={y === 228 ? "1.5" : "1"}
            fill="none"
          />
        ))}
        {latestGuideX ? <path d={`M ${latestGuideX} 22 L ${latestGuideX} 228`} stroke="color-mix(in srgb, white 18%, transparent 82%)" strokeWidth="1.2" fill="none" /> : null}
        <path d={buildLineAreaPath(leftSeries)} fill={`url(#${chartId}-left-fill)`} opacity="0.95" />
        <path d={buildLineAreaPath(rightSeries)} fill={`url(#${chartId}-right-fill)`} opacity="0.95" />
        <path d={buildLinePath(leftSeries)} stroke={leftColor} strokeWidth="3.5" fill="none" strokeLinecap="round" filter={`url(#${chartId}-glow)`} />
        <path d={buildLinePath(rightSeries)} stroke={rightColor} strokeWidth="3.5" fill="none" strokeLinecap="round" filter={`url(#${chartId}-glow)`} />
        {leftPoints.map((point, index) => (
          <g key={`left-${index}`}>
            {index === leftPoints.length - 1 ? <circle cx={point.x} cy={point.y} r={12} fill={leftColor} opacity="0.18" /> : null}
            <circle
              cx={point.x}
              cy={point.y}
              r={index === leftPoints.length - 1 ? 5.5 : 3}
              fill={leftColor}
              stroke="rgba(18, 24, 40, 0.96)"
              strokeWidth="2"
            />
          </g>
        ))}
        {rightPoints.map((point, index) => (
          <g key={`right-${index}`}>
            {index === rightPoints.length - 1 ? <circle cx={point.x} cy={point.y} r={12} fill={rightColor} opacity="0.18" /> : null}
            <circle
              cx={point.x}
              cy={point.y}
              r={index === rightPoints.length - 1 ? 5.5 : 3}
              fill={rightColor}
              stroke="rgba(18, 24, 40, 0.96)"
              strokeWidth="2"
            />
          </g>
        ))}
        <g className="chart-y-axis-labels">
          {yAxisTicks.map((tick, index) => (
            <text key={tick} x="10" y={[28, 94, 160, 228][index] + 4}>
              {formatChartMetric(tick, lowerIsBetter)}
            </text>
          ))}
        </g>
        <g className="chart-x-axis-labels">
          {values.map((entry, index) => (
            index % xAxisStep === 0 || index === values.length - 1 ? (
              <text key={entry.label} x={leftPoints[index]?.x ?? 0} y="258">
                {entry.label}
              </text>
            ) : null
          ))}
        </g>
      </svg>
      <div className="chart-legend-row">
        <span className="chart-legend-chip"><span className="chart-legend-dot" style={{ background: leftColor }} />User</span>
        <span className="chart-legend-chip"><span className="chart-legend-dot" style={{ background: rightColor }} />Team</span>
      </div>
      <div className="chart-summary-row">
        <strong>{buildRangeLabel(values)}</strong>
        <span>User avg {formatChartMetric(leftAverage, lowerIsBetter)}</span>
        <span>Team avg {formatChartMetric(rightAverage, lowerIsBetter)}</span>
      </div>
    </div>
  );
}

function PromoterBarChart({
  values,
}: {
  values: DashboardSentimentPoint[];
}) {
  const totalPromoters = values.reduce((sum, entry) => sum + entry.promoters, 0);
  const totalDetractors = values.reduce((sum, entry) => sum + entry.detractors, 0);
  const promoterScore = totalPromoters + totalDetractors > 0 ? Math.round((totalPromoters / (totalPromoters + totalDetractors)) * 100) : 0;
  const satisfactionSeries = buildDisplayedSatisfactionSeries(values);
  const monthlyScores = values.map(getSentimentScore);
  const delta = satisfactionSeries.length > 1
    ? satisfactionSeries[satisfactionSeries.length - 1] - satisfactionSeries[0]
    : 0;
  const trendPoints = buildTrendPoints(satisfactionSeries);
  const chartId = `satisfaction-${values.map((entry) => entry.label).join("-").replace(/[^a-z0-9-]+/gi, "-").toLowerCase()}`;
  const latestPoint = trendPoints[trendPoints.length - 1];

  return (
    <div className="satisfaction-trend-card">
      <div className="satisfaction-trend-header">
        <div className="satisfaction-trend-score">
          <strong>{promoterScore}</strong>
          <span>Net Promoter Score</span>
        </div>
        <div className="satisfaction-trend-delta">
          <strong>{delta >= 0 ? `+${delta}` : delta}</strong>
          <span>vs last 6 months</span>
        </div>
      </div>
      <div className="satisfaction-trend-plot">
        <svg viewBox="0 0 360 188" className="satisfaction-trend-svg" role="img" aria-label="Customer satisfaction trend">
          <defs>
            <linearGradient id={`${chartId}-fill`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--chart-neutral-fill)" stopOpacity="0.8" />
              <stop offset="100%" stopColor="var(--chart-neutral-fill)" stopOpacity="0.06" />
            </linearGradient>
          </defs>
          {[34, 74, 114, 154].map((y) => (
            <path
              key={y}
              d={`M 18 ${y} L 342 ${y}`}
              stroke="color-mix(in srgb, var(--line) 54%, transparent 46%)"
              strokeWidth="1"
              fill="none"
            />
          ))}
          <path d={buildTrendAreaPath(satisfactionSeries)} fill={`url(#${chartId}-fill)`} />
          <path d={buildTrendPath(satisfactionSeries)} stroke="var(--chart-neutral-line)" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          {trendPoints.map((point, index) => (
            <circle
              key={`${values[index]?.label ?? index}-point`}
              cx={point.x}
              cy={point.y}
              r={index === trendPoints.length - 1 ? 4.5 : 3}
              fill={index === trendPoints.length - 1 ? "var(--chart-neutral-dot)" : "var(--chart-neutral-line)"}
            />
          ))}
          {latestPoint ? (
            <>
              <circle cx={latestPoint.x} cy={latestPoint.y} r="7" fill="var(--chart-neutral-dot)" fillOpacity="0.12" />
              <text x={latestPoint.x - 10} y={latestPoint.y - 14} className="satisfaction-trend-label">
                {satisfactionSeries[satisfactionSeries.length - 1]}
              </text>
            </>
          ) : null}
        </svg>
      </div>
      <div className="mini-chart-legend">
        <span className="mini-chart-legend-chip">
          <span className="mini-chart-legend-dot neutral-line" />
          Satisfaction trend
        </span>
        <span className="mini-chart-legend-chip">
          <span className="mini-chart-legend-dot neutral-fill" />
          Trend area
        </span>
      </div>
      <div className="satisfaction-trend-footer">
        <span>{totalPromoters} promoters</span>
        <span>{totalDetractors} detractors</span>
        <span>{monthlyScores[monthlyScores.length - 1] ?? promoterScore}% current month</span>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const deviceType = useDeviceType();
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
  const [dropTargetToolId, setDropTargetToolId] = useState<DashboardToolId | null>(null);
  const [sessionUserId, setSessionUserId] = useState(getWorkspaceSession().userId);
  const [sessionDisplayName, setSessionDisplayName] = useState(getWorkspaceSession().displayName);
  const [mobileClaimSort, setMobileClaimSort] = useState<"recent" | "urgent" | "progress">("recent");
  const [selectedWordCloudCategory, setSelectedWordCloudCategory] = useState<"all" | "customer-positive" | "promoter" | "manager" | "detractor">("all");
  const [calendarMonthOffset, setCalendarMonthOffset] = useState(0);
  const [calendarBusinessWeekOffset, setCalendarBusinessWeekOffset] = useState(0);
  const [calendarView, setCalendarView] = useState<"month" | "business-week">("month");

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
      setSessionDisplayName(session.displayName);
      void refreshDashboard(session.userId);
    };
    window.addEventListener(eventName, syncSession);
    return () => window.removeEventListener(eventName, syncSession);
  }, []);

  const filteredComparisonSeries = useMemo(
    () => comparisonSeries.slice(-qualityRange),
    [comparisonSeries, qualityRange],
  );
  const uploadSummary = useMemo(() => analyzeUploadRecords(uploadRecords), [uploadRecords]);
  const detractorCloud = useMemo(
    () => buildCommentCloud(uploadRecords.filter((record) => record.npsScore >= 0 && record.npsScore <= 6).map((record) => record.customerComment), 12),
    [uploadRecords],
  );
  const promoterCloud = useMemo(
    () => buildCommentCloud(uploadRecords.filter((record) => record.npsScore >= 9).map((record) => record.customerComment), 12),
    [uploadRecords],
  );
  const positiveCustomerCloud = useMemo(
    () => buildCommentCloud(uploadRecords.filter((record) => record.npsScore >= 7).map((record) => record.customerComment), 12),
    [uploadRecords],
  );
  const negativeManagerCloud = useMemo(
    () =>
      buildCommentCloud(
        uploadRecords.filter((record) => record.qualityScore < 85).map((record) => record.managerComment),
        12,
      ),
    [uploadRecords],
  );
  const stageCounts = useMemo(() => {
    const values = claims.reduce(
      (accumulator, claim) => {
        const tone = thresholds ? evaluateClaimHealth(claim, thresholds).tone : getCompletionStage(computeClaimProgress(claim));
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
  const teamReminderNotes = useMemo(
    () => reminderNotes.filter((note) => note.audience === "team"),
    [reminderNotes],
  );
  const adjusterNotes = useMemo(
    () => reminderNotes.filter((note) => note.audience === "adjuster" && note.targetUserId === sessionUserId),
    [reminderNotes, sessionUserId],
  );

  const openActionPlans = useMemo(
    () => claims.flatMap((claim) => claim.actionItems.filter((item) => !item.completed)).length,
    [claims],
  );
  const starredCount = useMemo(() => claims.filter((claim) => claim.starred).length, [claims]);
  const completedActionPlans = useMemo(
    () => claims.flatMap((claim) => claim.actionItems.filter((item) => item.completed)).length,
    [claims],
  );
  const starredClaims = useMemo(() => claims.filter((claim) => claim.starred).slice(0, 4), [claims]);
  const actionFocus = useMemo(() => {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setHours(0, 0, 0, 0);
    startOfWeek.setDate(startOfWeek.getDate() - 7);

    const overdueItems: { claimId: string; insuredName: string; text: string; dueDate?: string }[] = [];
    const dueSoonItems: { claimId: string; insuredName: string; text: string; dueDate?: string }[] = [];
    const recentCompletedItems: { claimId: string; insuredName: string; text: string; completedAt?: string }[] = [];

    claims.forEach((claim) => {
      claim.actionItems.forEach((item) => {
        if (item.completed) {
          if (item.completedAt && new Date(item.completedAt) >= startOfWeek) {
            recentCompletedItems.push({ claimId: claim.id, insuredName: claim.insuredName, text: item.text, completedAt: new Date(item.completedAt).toLocaleDateString() });
          }
          return;
        }

        if (item.dueDate) {
          const due = new Date(item.dueDate);
          const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays < 0) {
            overdueItems.push({ claimId: claim.id, insuredName: claim.insuredName, text: item.text, dueDate: new Date(item.dueDate).toLocaleDateString() });
            return;
          }
          if (diffDays <= 3) {
            dueSoonItems.push({ claimId: claim.id, insuredName: claim.insuredName, text: item.text, dueDate: new Date(item.dueDate).toLocaleDateString() });
            return;
          }
        }
      });
    });

    return {
      overdueItems: overdueItems.slice(0, 6),
      dueSoonItems: dueSoonItems.slice(0, 6),
      recentCompletedItems: recentCompletedItems.slice(0, 6),
    };
  }, [claims]);
  const mobileSortedClaims = useMemo(() => {
    const ranked = claims.filter((claim) => claim.status !== "closed");
    return [...ranked].sort((left, right) => {
      if (mobileClaimSort === "urgent") {
        const leftRisk = evaluateClaimFlag(left)?.level ?? 0;
        const rightRisk = evaluateClaimFlag(right)?.level ?? 0;
        if (rightRisk !== leftRisk) return rightRisk - leftRisk;
      }

      if (mobileClaimSort === "progress") {
        const progressDiff = computeClaimProgress(right) - computeClaimProgress(left);
        if (progressDiff !== 0) return progressDiff;
      }

      const leftDate = new Date(left.assignmentDate || left.notificationDate || left.lossDate || 0).getTime();
      const rightDate = new Date(right.assignmentDate || right.notificationDate || right.lossDate || 0).getTime();
      return rightDate - leftDate;
    }).slice(0, 4);
  }, [claims, mobileClaimSort]);
  const calendarBaseDate = useMemo(() => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() + calendarMonthOffset);
    return date;
  }, [calendarMonthOffset]);
  const calendarLabel = useMemo(
    () => calendarBaseDate.toLocaleDateString([], { month: "long", year: "numeric" }),
    [calendarBaseDate],
  );
  const calendarCells = useMemo(() => buildCalendarMonth(calendarBaseDate), [calendarBaseDate]);
  const calendarEvents = useMemo(() => {
    const eventMap = new Map<string, { label: string; tone: "blue" | "yellow" | "green" | "red" }[]>();
    const addEvent = (rawDate: string | undefined, label: string, tone: "blue" | "yellow" | "green" | "red") => {
      if (!rawDate) return;
      const date = new Date(rawDate);
      if (Number.isNaN(date.getTime())) return;
      const key = date.toISOString().slice(0, 10);
      const existing = eventMap.get(key) ?? [];
      eventMap.set(key, [...existing, { label, tone }].slice(0, 3));
    };

    claims.forEach((claim) => {
      addEvent(claim.assignmentDate, `${claim.insuredName} assigned`, "blue");
      addEvent(claim.contactDate, `${claim.insuredName} contact`, "yellow");
      addEvent(claim.inspectionDate, `${claim.insuredName} inspection`, "red");
      addEvent(claim.paymentDate, `${claim.insuredName} payment`, "green");
      claim.actionItems.forEach((item) => addEvent(item.dueDate, item.text, item.completed ? "green" : "yellow"));
    });
    reminderNotes.forEach((note) => addEvent(note.updatedAt, note.title, note.audience === "team" ? "blue" : "green"));
    return eventMap;
  }, [claims, reminderNotes]);
  const upcomingCalendarEvents = useMemo(() => {
    const monthPrefix = calendarBaseDate.toISOString().slice(0, 7);
    return Array.from(calendarEvents.entries())
      .filter(([date]) => date.startsWith(monthPrefix))
      .sort(([left], [right]) => left.localeCompare(right))
      .slice(0, 5);
  }, [calendarBaseDate, calendarEvents]);
  const businessWeekBaseDate = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() + calendarBusinessWeekOffset * 7);
    date.setHours(0, 0, 0, 0);
    return date;
  }, [calendarBusinessWeekOffset]);
  const businessWeekDays = useMemo(() => buildBusinessWeek(businessWeekBaseDate), [businessWeekBaseDate]);
  const businessWeekLabel = useMemo(() => {
    const first = businessWeekDays[0];
    const last = businessWeekDays[businessWeekDays.length - 1];
    if (!first || !last) return "";
    const firstDate = new Date(first.iso);
    const lastDate = new Date(last.iso);
    return `${firstDate.toLocaleDateString([], { month: "short", day: "numeric" })} - ${lastDate.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}`;
  }, [businessWeekDays]);
  const businessWeekEvents = useMemo(() => (
    businessWeekDays.map((day) => ({
      ...day,
      events: calendarEvents.get(day.iso) ?? [],
    }))
  ), [businessWeekDays, calendarEvents]);
  const needsReviewClaims = useMemo(() => {
    if (!thresholds) return [];
    return claims.filter((claim) => {
      if (claim.underReview) return true;
      if (evaluateClaimFlag(claim)) return true;
      return evaluateClaimHealth(claim, thresholds).tone === "red";
    });
  }, [claims, thresholds]);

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
  const avgResolutionTime = filteredComparisonSeries.length
    ? (filteredComparisonSeries.reduce((sum, entry) => sum + entry.userTimeToPay, 0) / filteredComparisonSeries.length).toFixed(1)
    : "0.0";
  const avgQualityScore = filteredComparisonSeries.length
    ? Math.round(filteredComparisonSeries.reduce((sum, entry) => sum + entry.userQuality, 0) / filteredComparisonSeries.length)
    : 0;
  const inReviewCount = claims.filter((claim) => claim.underReview).length;
  const pendingResponseCount = claims.filter((claim) => claim.status === "pending").length;
  const readyToCloseCount = claims.filter((claim) => computeClaimProgress(claim) >= 90).length;
  const needsReviewCount = needsReviewClaims.length;
  const remindersWidget = analyticsConfig.widgets.find((widget) => widget.id === "quality-driver-mix" && widget.enabled);
  const visibleTools = dashboardLayout.tools.filter((tool) => tool.visible);
  const fullWidthToolIds = new Set<DashboardToolId>(["language-signals"]);
  const wordCloudGroups = [
    {
      key: "customer-positive" as const,
      title: "Positive Customer Feedback",
      subtitle: "Promoters and strong passives",
      words: positiveCustomerCloud,
      tone: "positive" as const,
      accentColor: "#2458e6",
      colorOffset: 0,
    },
    {
      key: "promoter" as const,
      title: "Promoter Language",
      subtitle: "Best NPS phrases",
      words: promoterCloud,
      tone: "positive" as const,
      accentColor: "#157347",
      colorOffset: 3,
    },
    {
      key: "manager" as const,
      title: "Negative Manager Feedback",
      subtitle: "Low-quality coaching language",
      words: negativeManagerCloud,
      tone: "muted" as const,
      accentColor: "#7b1e2b",
      colorOffset: 0,
    },
    {
      key: "detractor" as const,
      title: "Detractor Language",
      subtitle: "Lowest NPS phrases",
      words: detractorCloud,
      tone: "muted" as const,
      accentColor: "#8b5cf6",
      colorOffset: 0,
    },
  ];
  const displayedWordCloudGroups = selectedWordCloudCategory === "all"
    ? wordCloudGroups
    : wordCloudGroups.filter((group) => group.key === selectedWordCloudCategory);
  const mainTools = visibleTools.filter((tool) => !fullWidthToolIds.has(tool.id));
  const fullWidthTools = visibleTools.filter((tool) => fullWidthToolIds.has(tool.id));
  const mobileClaims = [...troubleClaims, ...claims.filter((claim) => !troubleClaims.some((entry) => entry.id === claim.id))]
    .slice(0, 3);
  const claimsHealthBar = [
    stageCounts[2],
    stageCounts[1],
    stageCounts[0],
  ];
  const overallClaimsTone = getOverallClaimsTone(stageCounts);
  const draggedTool = draggedToolId ? visibleTools.find((tool) => tool.id === draggedToolId) ?? null : null;
  const editPreviewTools = (() => {
    if (!layoutEditMode) return visibleTools;
    if (!draggedToolId) return visibleTools;

    const ordered = [...visibleTools];
    const draggedIndex = ordered.findIndex((tool) => tool.id === draggedToolId);
    if (draggedIndex === -1) return visibleTools;

    const [dragged] = ordered.splice(draggedIndex, 1);
    if (!dropTargetToolId) {
      ordered.splice(draggedIndex, 0, dragged);
      return ordered;
    }

    const targetIndex = ordered.findIndex((tool) => tool.id === dropTargetToolId);
    if (targetIndex === -1) {
      ordered.splice(draggedIndex, 0, dragged);
      return ordered;
    }

    ordered.splice(targetIndex, 0, {
      ...dragged,
      id: `${dragged.id}-preview` as DashboardToolId,
      title: `Drop ${dragged.title}`,
    });
    return ordered;
  })();
  const editPreviewLayoutTools = (() => {
    if (!dashboardLayout) return [] as UserDashboardLayout["tools"];
    if (!layoutEditMode || !draggedToolId) return dashboardLayout.tools;

    const ordered = [...dashboardLayout.tools];
    const draggedIndex = ordered.findIndex((tool) => tool.id === draggedToolId);
    if (draggedIndex === -1) return dashboardLayout.tools;

    const [dragged] = ordered.splice(draggedIndex, 1);
    if (!dropTargetToolId) {
      ordered.splice(draggedIndex, 0, dragged);
      return ordered;
    }

    const targetIndex = ordered.findIndex((tool) => tool.id === dropTargetToolId);
    if (targetIndex === -1) {
      ordered.splice(draggedIndex, 0, dragged);
      return ordered;
    }

    ordered.splice(targetIndex, 0, {
      ...dragged,
      id: `${dragged.id}-preview` as DashboardToolId,
      title: `Drop ${dragged.title}`,
    });
    return ordered;
  })();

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

  async function handleToggleCollapsed(toolId: DashboardToolId) {
    if (!dashboardLayout) return;
    const next = {
      ...dashboardLayout,
      tools: dashboardLayout.tools.map((tool) =>
        tool.id === toolId
          ? { ...tool, collapsed: !tool.collapsed }
          : tool,
      ),
    };
    await saveLayout(next);
  }

  async function handleRemoveTool(toolId: DashboardToolId) {
    if (!dashboardLayout) return;
    const visibleCount = dashboardLayout.tools.filter((tool) => tool.visible).length;
    const targetTool = dashboardLayout.tools.find((tool) => tool.id === toolId);
    if (!targetTool || !targetTool.visible || visibleCount <= 1) return;
    if (!window.confirm(`Remove ${targetTool.title} from this dashboard? You can add it back later.`)) return;
    const next = {
      ...dashboardLayout,
      tools: dashboardLayout.tools.map((tool) =>
        tool.id === toolId
          ? { ...tool, visible: false, collapsed: false }
          : tool,
      ),
    };
    await saveLayout(next);
  }

  async function handleResetLayout() {
    const next = await resetUserDashboardLayout(sessionUserId);
    setDashboardLayout(next);
    setLayoutEditMode(false);
    setDraggedToolId(null);
    setDropTargetToolId(null);
  }

  async function handleReorderByIds(sourceId: DashboardToolId, targetId: DashboardToolId) {
    if (!dashboardLayout) return;
    if (sourceId === targetId) return;
    const tools = [...dashboardLayout.tools];
    const draggedIndex = tools.findIndex((tool) => tool.id === sourceId);
    const targetIndex = tools.findIndex((tool) => tool.id === targetId);
    if (draggedIndex === -1 || targetIndex === -1) return;
    const [moved] = tools.splice(draggedIndex, 1);
    tools.splice(targetIndex, 0, moved);
    setDraggedToolId(null);
    setDropTargetToolId(null);
    await saveLayout({ ...dashboardLayout, tools });
  }

  async function handleReorder(targetId: DashboardToolId) {
    if (!draggedToolId) return;
    await handleReorderByIds(draggedToolId, targetId);
  }

  function renderAnalyticsWidget(widgetId: DashboardWidgetId, chartType: DashboardWidgetChartType) {
    if (widgetId === "quality-driver-mix") {
      return (
        <div className="list">
          {teamReminderNotes.length ? teamReminderNotes.map((note) => (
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

    return null;
  }

  function renderTool(toolId: DashboardToolId) {
    switch (toolId) {
      case "personal-calendar":
        return (
          <>
            <div className="section-heading">
              <div>
                <h3 style={{ margin: 0 }}>My Calendar</h3>
                <div className="muted" style={{ marginTop: 6 }}>A personal planning view for claim milestones, reminders, and action-plan dates.</div>
              </div>
              <div className="manager-inline-actions">
                <button type="button" className={`ghost-button ${calendarView === "month" ? "active" : ""}`} onClick={() => setCalendarView("month")}>Month</button>
                <button type="button" className={`ghost-button ${calendarView === "business-week" ? "active" : ""}`} onClick={() => setCalendarView("business-week")}>Business Week</button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => {
                    if (calendarView === "business-week") {
                      setCalendarBusinessWeekOffset((current) => current - 1);
                      return;
                    }
                    setCalendarMonthOffset((current) => current - 1);
                  }}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => {
                    setCalendarMonthOffset(0);
                    setCalendarBusinessWeekOffset(0);
                  }}
                >
                  Today
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => {
                    if (calendarView === "business-week") {
                      setCalendarBusinessWeekOffset((current) => current + 1);
                      return;
                    }
                    setCalendarMonthOffset((current) => current + 1);
                  }}
                >
                  Next
                </button>
              </div>
            </div>
            <div style={{ display: "grid", gap: 12, marginTop: 12, gridTemplateColumns: "minmax(0, 1.75fr) minmax(200px, 0.9fr)" }}>
              {calendarView === "business-week" ? (
                <div style={{ display: "grid", gap: 8 }}>
                  <div style={{ fontWeight: 700, marginBottom: 2, fontSize: 14 }}>Business week | {businessWeekLabel}</div>
                  {businessWeekEvents.map((day) => (
                    <div key={day.key} className="history-row" style={{ borderRadius: 14, padding: 12 }}>
                      <div className="prominent-row">
                        <strong>{day.label} {day.dayNumber}</strong>
                        <span className="claims-browser-utility-chip">{day.events.length} item{day.events.length === 1 ? "" : "s"}</span>
                      </div>
                      <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                        {day.events.length ? day.events.map((event, index) => (
                          <div key={`${day.key}-${index}`} style={{ display: "grid", gridTemplateColumns: "10px minmax(0, 1fr)", gap: 10, alignItems: "start" }}>
                            <span
                              style={{
                                width: 10,
                                height: 10,
                                marginTop: 4,
                                borderRadius: 999,
                                display: "inline-block",
                                background: event.tone === "red" ? "var(--danger)" : event.tone === "green" ? "var(--success)" : event.tone === "yellow" ? "var(--warning)" : "var(--primary)",
                              }}
                            />
                            <span>{event.label}</span>
                          </div>
                        )) : <div className="muted">No scheduled business-week items.</div>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6 }}>
                  <div style={{ gridColumn: "1 / -1", fontWeight: 700, marginBottom: 2, fontSize: 14 }}>{calendarLabel}</div>
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                    <div key={day} className="muted" style={{ fontSize: 11, textAlign: "center" }}>{day}</div>
                  ))}
                  {calendarCells.map((cell) => {
                    const events = cell.iso ? calendarEvents.get(cell.iso) ?? [] : [];
                    return (
                      <div
                        key={cell.key}
                        style={{
                          minHeight: 52,
                          borderRadius: 12,
                          border: "1px solid var(--line)",
                          padding: 8,
                          background: cell.inMonth ? "var(--panel)" : "color-mix(in srgb, var(--panel) 55%, transparent 45%)",
                          opacity: cell.inMonth ? 1 : 0.45,
                        }}
                      >
                        <strong style={{ fontSize: 12 }}>{cell.label}</strong>
                        <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 6 }}>
                          {events.map((event, index) => (
                            <span
                              key={`${cell.key}-${index}`}
                              title={event.label}
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: 999,
                                display: "inline-block",
                                background: event.tone === "red" ? "var(--danger)" : event.tone === "green" ? "var(--success)" : event.tone === "yellow" ? "var(--warning)" : "var(--primary)",
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="list">
                <strong>{calendarView === "business-week" ? "This business week" : "Upcoming this month"}</strong>
                <div className="muted">{calendarView === "business-week" ? `The closest workweek items in ${businessWeekLabel}.` : `The closest claim and reminder dates in ${calendarLabel}.`}</div>
                {(calendarView === "business-week" ? businessWeekEvents.filter((entry) => entry.events.length).map((entry) => [entry.iso, entry.events] as const) : upcomingCalendarEvents).length ? (calendarView === "business-week" ? businessWeekEvents.filter((entry) => entry.events.length).map((entry) => [entry.iso, entry.events] as const) : upcomingCalendarEvents).map(([date, events]) => (
                  <div key={date} className="history-row" style={{ padding: 12 }}>
                    <strong>{new Date(date).toLocaleDateString([], { month: "short", day: "numeric" })}</strong>
                    <div style={{ marginTop: 6 }}>{events[0]?.label}</div>
                    <div className="muted" style={{ marginTop: 6 }}>{events.length} item{events.length === 1 ? "" : "s"}</div>
                  </div>
                )) : <div className="history-row">{calendarView === "business-week" ? "No claim events are scheduled in this business week yet." : "No claim events are scheduled in this month yet."}</div>}
              </div>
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
                  leftColor="var(--chart-user)"
                  rightColor="var(--chart-team)"
                />
                <ComparisonLineChart
                  title="Quality trend"
                  values={filteredComparisonSeries}
                  leftKey="userQuality"
                  rightKey="teamQuality"
                  leftColor="var(--chart-user)"
                  rightColor="var(--chart-team)"
                />
              </div>
            </div>
          </>
        );
      case "team-reminders":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Team Reminders</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>Manager-published guidance lives high on the dashboard so every rep sees the same weekly and monthly focus before touching a file.</div>
            {remindersWidget ? renderAnalyticsWidget(remindersWidget.id, remindersWidget.chartType) : <div className="history-row">Manager reminders are not enabled right now.</div>}
          </>
        );
      case "customer-voice":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Action Focus</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>The quickest place to see what is overdue, what should be handled next, and what just got cleared.</div>
            <ActionFocusChart
              overdueItems={actionFocus.overdueItems}
              dueSoonItems={actionFocus.dueSoonItems}
              recentCompletedItems={actionFocus.recentCompletedItems}
              onOpenClaim={(claimId) => navigate(`/claims?claimId=${claimId}`)}
            />
          </>
        );
      case "starred-claims":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Starred Claims</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>Quick-return files with the latest action-plan context so reps can restart work without re-reading the whole file.</div>
            <div className="list">
              {starredClaims.length ? starredClaims.map((claim) => (
                <button className="card claim-card-button muted-priority-card muted-priority-card-yellow" key={claim.id} onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                  <div className="section-heading">
                    <strong>{claim.insuredName}</strong>
                    <span className="star-chip active">{"\u2605"}</span>
                  </div>
                  <div className="muted" style={{ marginTop: 6 }}>{claim.claimNumber} | {claim.lossType.toUpperCase()}</div>
                  <div className="muted" style={{ marginTop: 8 }}>{getLatestActionPlanPreview(claim)}</div>
                </button>
              )) : <div className="history-row">No starred claims right now.</div>}
            </div>
          </>
        );
      case "needs-review":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Needs Review</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>Files missing timing targets surface here first so the next best action is obvious and supportive instead of punitive.</div>
            <div className="list">
              {needsReviewClaims.length ? needsReviewClaims.map((claim) => (
                <button className="card claim-card-button muted-priority-card muted-priority-card-red" key={claim.id} onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                  <strong>{claim.insuredName}</strong>
                  <div className="muted" style={{ marginTop: 6 }}>
                    {claim.claimNumber} | {claim.lossType.toUpperCase()} | {computeClaimProgress(claim)}% progress
                  </div>
                  <div className="muted" style={{ marginTop: 8 }}>
                    {evaluateClaimFlag(claim)?.reason ?? evaluateClaimHealth(claim, thresholds!).reasons[0] ?? claim.nextAction}
                  </div>
                </button>
              )) : <div className="history-row">No files need review right now.</div>}
            </div>
          </>
        );
      case "adjuster-notes":
        return (
          <>
            <h3 style={{ marginTop: 0 }}>Manager Notes For You</h3>
            <div className="muted" style={{ marginTop: 6, marginBottom: 12 }}>Manager-only coaching notes for your files appear here so team-wide reminders and personal guidance stay separate.</div>
            <div className="list">
              {adjusterNotes.length ? (
                adjusterNotes.map((note) => (
                  <div key={note.id} className="history-row dashboard-reminder-card">
                    <div className="prominent-row">
                      <strong>{note.title}</strong>
                      <span className={`metric-pill metric-pill-${note.cadence === "weekly" ? "yellow" : "blue"}`}>
                        {note.cadence}
                      </span>
                    </div>
                    <div style={{ marginTop: 8 }}>{note.body}</div>
                    <div className="muted" style={{ marginTop: 8 }}>
                      Targeted to {note.targetDisplayName ?? "this adjuster"}
                    </div>
                  </div>
                ))
              ) : (
                <div className="history-row">No manager note is targeted to you right now.</div>
              )}
            </div>
          </>
        );
      case "promoter-trend":
        return (
          <>
            <div className="section-heading">
              <div>
                <h3 style={{ margin: 0 }}>Customer Satisfaction Trend</h3>
                <div className="muted" style={{ marginTop: 6 }}>
                  Net promoter momentum across the latest closed-claim survey cycle.
                </div>
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              {sentimentSeries.length ? (
                <PromoterBarChart values={sentimentSeries.slice(-6)} />
              ) : (
                <div className="history-row">No customer satisfaction activity has been recorded yet.</div>
              )}
            </div>
          </>
        );
      case "language-signals":
        return (
          <>
            <div className="section-heading">
              <div>
                <h3 style={{ margin: 0 }}>Word Clouds</h3>
                <div className="muted" style={{ marginTop: 6 }}>Comment patterns from customers and manager review data, grouped into cleaner word clouds for quick scanning.</div>
              </div>
            </div>
            <div className="word-cloud-filter-row" style={{ marginTop: 14 }}>
              <button
                type="button"
                className={`word-cloud-filter-chip ${selectedWordCloudCategory === "all" ? "active" : ""}`}
                onClick={() => setSelectedWordCloudCategory("all")}
              >
                All
              </button>
              {wordCloudGroups.map((group) => (
                <button
                  key={group.key}
                  type="button"
                  className={`word-cloud-filter-chip ${selectedWordCloudCategory === group.key ? "active" : ""}`}
                  style={selectedWordCloudCategory === group.key ? { backgroundColor: group.accentColor, borderColor: group.accentColor, color: "#fff" } : undefined}
                  onClick={() => setSelectedWordCloudCategory(group.key)}
                >
                  {group.title}
                </button>
              ))}
            </div>
            <div className="language-signals-grid" style={{ marginTop: 14 }}>
              {displayedWordCloudGroups.map((group) => (
                <WordCloudCard
                  key={group.key}
                  title={group.title}
                  subtitle={group.subtitle}
                  words={group.words}
                  tone={group.tone}
                  accentColor={group.accentColor}
                  colorOffset={group.colorOffset}
                />
              ))}
            </div>
          </>
        );
      default:
        return null;
    }
  }

  function renderDashboardToolCard(tool: typeof visibleTools[number]) {
    const isPreviewSlot = tool.id.toString().endsWith("-preview");
    if (isPreviewSlot) {
      return (
        <section
          key={tool.id}
          className={`panel dashboard-tool-shell dashboard-tool-shell-preview ${tool.size === "full" ? "dashboard-tool-shell-full" : "dashboard-tool-shell-half"}`}
        >
          <div className="dashboard-tool-preview-placeholder">
            <span className="dashboard-tool-preview-label">Drop here</span>
            <strong>{draggedTool?.title ?? tool.title.replace(/^Drop /, "")}</strong>
          </div>
        </section>
      );
    }

    return (
      <section
        key={tool.id}
        className={`panel dashboard-tool-shell dashboard-tool-shell-${tool.id} ${tool.size === "full" ? "dashboard-tool-shell-full" : "dashboard-tool-shell-half"} ${tool.collapsed ? "dashboard-tool-shell-collapsed" : ""} ${layoutEditMode ? "dashboard-tool-shell-editable" : ""} ${draggedToolId === tool.id ? "dashboard-tool-shell-dragging" : ""} ${dropTargetToolId === tool.id ? "dashboard-tool-shell-drop-target" : ""}`}
        onDragEnter={() => {
          if (layoutEditMode && draggedToolId && draggedToolId !== tool.id) {
            setDropTargetToolId(tool.id);
          }
        }}
        onDragOver={(event) => {
          if (layoutEditMode) event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          void handleReorder(tool.id);
        }}
        onDragEnd={() => {
          setDraggedToolId(null);
          setDropTargetToolId(null);
        }}
      >
        {layoutEditMode ? (
          <div className="dashboard-tool-toolbar">
            <button
              type="button"
              className="dashboard-tool-handle"
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                setDraggedToolId(tool.id);
              }}
              onDragEnd={() => {
                setDraggedToolId(null);
                setDropTargetToolId(null);
              }}
              aria-label={`Drag ${tool.title}`}
              title={`Drag ${tool.title}`}
            >
              Drag
            </button>
            <div className="dashboard-tool-chip-actions">
              <button type="button" className="ghost-button icon-button" onClick={() => void handleToggleCollapsed(tool.id)} title={tool.collapsed ? "Expand tool" : "Collapse tool"}>
                {tool.collapsed ? "+" : "_"}
              </button>
              <button type="button" className="ghost-button icon-button" onClick={() => void handleRemoveTool(tool.id)} disabled={visibleTools.length <= 1} title="Remove tool">
                -
              </button>
            </div>
          </div>
        ) : (
          <div className="dashboard-tool-quick-actions">
            <button
              type="button"
              className="ghost-button icon-button dashboard-tool-collapse-button"
              onClick={() => void handleToggleCollapsed(tool.id)}
              title={tool.collapsed ? "Expand tool" : "Collapse tool"}
              aria-label={tool.collapsed ? `Expand ${tool.title}` : `Collapse ${tool.title}`}
            >
              {tool.collapsed ? "+" : "_"}
            </button>
          </div>
        )}
        {tool.collapsed ? (
          <div className="dashboard-tool-collapsed-copy">
            <strong>{tool.title}</strong>
            <span className="muted">Collapsed for a smaller dashboard footprint.</span>
          </div>
        ) : renderTool(tool.id)}
      </section>
    );
  }

  if (deviceType === "phone") {
    return (
      <section className="page page-grid dashboard-mobile-page">
        <div className="dashboard-mobile-shell">
          <div className="dashboard-mobile-hero animate-scale-in">
            <div className="dashboard-mobile-command-top">
              <div>
                <span className="dashboard-mobile-greeting">Good morning</span>
                <strong>{sessionDisplayName}</strong>
              </div>
              <button type="button" className="dashboard-mobile-avatar" onClick={() => navigate("/claims")} aria-label="Open claims workspace">
                {sessionDisplayName.slice(0, 1)}
              </button>
            </div>
            <div className="dashboard-mobile-kpi-row">
              <div className="dashboard-mobile-kpi-card">
                <span>Active</span>
                <strong>{metrics.openClaims}</strong>
              </div>
              <div className="dashboard-mobile-kpi-card">
                <span>Pending</span>
                <strong>{pendingResponseCount}</strong>
              </div>
              <div className="dashboard-mobile-kpi-card">
                <span>Today</span>
                <strong>{Math.min(metrics.openClaims, 3)}</strong>
              </div>
            </div>
          </div>

          <div className="dashboard-mobile-body">
            <div className="dashboard-mobile-section-head">
              <strong>Quick Actions</strong>
            </div>
            <div className="dashboard-mobile-actions">
              <button type="button" className="dashboard-mobile-action-card btn-mobile" onClick={() => navigate("/intake")}>
                <span className="dashboard-mobile-action-icon plus">+</span>
                <span className="dashboard-mobile-action-copy">New Claim</span>
              </button>
              <button type="button" className="dashboard-mobile-action-card btn-mobile" onClick={() => navigate("/photos")}>
                <span className="dashboard-mobile-action-icon camera">◌</span>
                <span className="dashboard-mobile-action-copy">Add Photos</span>
              </button>
            </div>

            <div className="dashboard-mobile-section-head">
              <strong>Active Claims</strong>
              <button type="button" className="dashboard-mobile-link-button" onClick={() => navigate("/claims")}>View All</button>
            </div>
            <div className="dashboard-mobile-sort-row" aria-label="Sort active claims">
              {(["recent", "urgent", "progress"] as const).map((sortOption) => (
                <button
                  key={sortOption}
                  type="button"
                  className={`dashboard-mobile-sort-chip ${mobileClaimSort === sortOption ? "active" : ""}`}
                  onClick={() => setMobileClaimSort(sortOption)}
                >
                  {sortOption === "recent" ? "Recent" : sortOption === "urgent" ? "Urgent" : "Progress"}
                </button>
              ))}
            </div>
            <div className="dashboard-mobile-claim-list">
              {mobileSortedClaims.map((claim, index) => {
                const progress = computeClaimProgress(claim);
                const tone = claim.underReview ? "green" : claim.status === "pending" ? "yellow" : progress < 50 ? "red" : "blue";
                const badgeLabel = claim.underReview ? "Review" : claim.status === "pending" ? "Pending" : progress < 50 ? "Urgent" : "Open";
                return (
                  <button key={claim.id} type="button" className="dashboard-mobile-claim-card animate-fade-in-up stagger-item" style={{ animationDelay: `${index * 50}ms` }} onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                    <div className="dashboard-mobile-claim-head">
                      <div className="dashboard-mobile-claim-title-row">
                        <strong>{claim.claimNumber}</strong>
                        <span className={`dashboard-mobile-claim-badge ${tone}`}>{badgeLabel}</span>
                      </div>
                      <span className="dashboard-mobile-claim-arrow">›</span>
                    </div>
                    <span className="dashboard-mobile-claim-loss">{claim.lossType} - {claim.policyType || "Residential"}</span>
                    <div className="dashboard-mobile-claim-meta">
                      <span>{formatRelativeClaimTime(claim)}</span>
                      <span>{getClaimDistanceHint(claim)}</span>
                    </div>
                    <div className="dashboard-mobile-progress-block">
                      <div className="dashboard-mobile-progress-meta">
                        <span>Progress</span>
                        <strong>{progress}%</strong>
                      </div>
                      <div className="dashboard-mobile-progress-track">
                        <span className={`dashboard-mobile-progress-fill ${tone}`} style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Dashboard Module"
        title="Claims Operations Dashboard"
        description="The daily adjuster dashboard for live priorities, reminders, support signals, and the fastest path into claim work."
      />
      {deviceType === "tablet" ? (
        <div className="dashboard-tablet-overview">
          <div className="panel dashboard-tablet-summary">
            <span className="dashboard-mobile-kicker">Tablet review workbench</span>
            <strong>{sessionDisplayName}</strong>
            <p className="muted">Use the tablet layout for broader review, side-by-side scanning, and quicker jumps into claim work.</p>
            <div className="dashboard-tablet-summary-chips">
              <span className="claims-browser-utility-chip">{metrics.openClaims} open</span>
              <span className="claims-browser-utility-chip">{needsReviewCount} needs review</span>
              <span className="claims-browser-utility-chip">{openActionPlans} open actions</span>
            </div>
          </div>
          <div className="panel dashboard-tablet-summary">
            <span className="dashboard-mobile-kicker">Priority files</span>
            <div className="dashboard-tablet-priority-list">
              {mobileClaims.map((claim) => (
                <button key={claim.id} type="button" className="dashboard-tablet-priority-card" onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                  <strong>{claim.insuredName}</strong>
                  <span>{claim.claimNumber} | {claim.nextAction || "No next action"}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      <div className="panel dashboard-desk-banner">
        <div>
          <strong>{sessionDisplayName}</strong>
          <div className="muted" style={{ marginTop: 6 }}>
            This dashboard is scoped to the current adjuster workspace. Manager reminders and personal notes shown here are filtered to this desk.
          </div>
        </div>
        <div className="dashboard-desk-banner-metrics">
          <span className="claims-browser-utility-chip">{claims.length} claims</span>
          <span className="claims-browser-utility-chip">{starredCount} starred</span>
          <span className="claims-browser-utility-chip">{needsReviewCount} needs review</span>
          <span className="claims-browser-utility-chip">{openActionPlans} open actions</span>
        </div>
      </div>

      <div className="dashboard-kpi-strip">
        <div className="dashboard-kpi-card">
          <div className="dashboard-kpi-icon">○</div>
          <span>Open Claims</span>
          <strong>{metrics.openClaims}</strong>
          <small>{starredCount} starred ready to revisit</small>
        </div>
        <div className="dashboard-kpi-card">
          <div className="dashboard-kpi-icon">↗</div>
          <span>Avg Resolution Time</span>
          <strong>{avgResolutionTime}d</strong>
          <small>Current user handling window</small>
        </div>
        <div className="dashboard-kpi-card">
          <div className="dashboard-kpi-icon">✓</div>
          <span>Open Action Plans</span>
          <strong>{openActionPlans}</strong>
          <small>{completedActionPlans} completed recently</small>
        </div>
        <div className="dashboard-kpi-card">
          <div className="dashboard-kpi-icon">★</div>
          <span>Quality Score</span>
          <strong>{avgQualityScore}%</strong>
          <small>Current personal benchmark window</small>
        </div>
      </div>

      <div className="dashboard-customize-strip">
        <div className="dashboard-customize-copy">
          <strong>Customize Dashboard</strong>
          <span>{layoutEditMode ? "Drag the live cards below to reorder them, or use the top-right control to minimize any tool." : "Show, remove, collapse, and reorder tools without changing manager-owned inputs."}</span>
        </div>
        <div className="manager-inline-actions">
          <button type="button" className={`ghost-button ${layoutEditMode ? "active" : ""}`} onClick={() => setLayoutEditMode((current) => !current)}>
            {layoutEditMode ? "Close" : "Customize Dashboard"}
          </button>
          {layoutEditMode ? <button type="button" className="ghost-button" onClick={() => void handleResetLayout()}>Restore Standard</button> : null}
        </div>
      </div>

      {layoutEditMode ? (
        <div className="panel dashboard-wizard-panel compact-tool-panel">
          <div className="section-heading">
            <div>
              <h3 style={{ margin: 0 }}>Dashboard Tool Wizard</h3>
              <div className="muted" style={{ marginTop: 6 }}>
                Use the minus sign to remove a tool, the collapse button to shrink it, and drag the live cards below to reorder them.
              </div>
            </div>
          </div>
          <div className="dashboard-layout-controls dashboard-layout-controls-grid">
            {editPreviewLayoutTools.map((tool) => {
              const isPreviewSlot = tool.id.toString().endsWith("-preview");
              return isPreviewSlot ? (
                <div
                  key={tool.id}
                  className="dashboard-tool-chip-card dashboard-tool-shell-drop-target"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dropTargetToolId && draggedToolId) {
                      void handleReorderByIds(draggedToolId, dropTargetToolId);
                    }
                  }}
                >
                  <div className="dashboard-tool-chip-copy">
                    <strong>{draggedTool?.title ?? tool.title.replace(/^Drop /, "")}</strong>
                    <div className="muted">Drop here to move the dashboard order.</div>
                  </div>
                  <div className="dashboard-tool-preview dashboard-tool-preview-cloud">
                    <span>drop</span>
                    <span>reorder</span>
                    <span>tool</span>
                  </div>
                </div>
              ) : (
              <div
                key={tool.id}
                className={`dashboard-tool-chip-card ${tool.visible ? "active" : ""} ${draggedToolId === tool.id ? "dashboard-tool-shell-dragging" : ""} ${dropTargetToolId === tool.id ? "dashboard-tool-shell-drop-target" : ""}`}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  setDraggedToolId(tool.id);
                }}
                onDragEnter={() => {
                  if (draggedToolId && draggedToolId !== tool.id) {
                    setDropTargetToolId(tool.id);
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  void handleReorderByIds(draggedToolId ?? tool.id, tool.id);
                }}
                onDragEnd={() => {
                  setDraggedToolId(null);
                  setDropTargetToolId(null);
                }}
                aria-label={`Reorder ${tool.title}`}
                title={`Drag to reorder ${tool.title}`}
              >
                <div className="dashboard-tool-chip-copy">
                  <strong>{tool.title}</strong>
                  <div className="muted">{tool.visible ? (tool.collapsed ? "Collapsed on dashboard" : "Showing on dashboard") : "Removed from dashboard"}</div>
                </div>
                <DashboardToolPreview toolId={tool.id} />
                <div className="dashboard-tool-chip-actions">
                  <button type="button" className="ghost-button" onClick={() => void handleToggleTool(tool.id)}>
                    {tool.visible ? "Hide" : "Add"}
                  </button>
                  <button type="button" className="ghost-button icon-button" onClick={() => void handleToggleCollapsed(tool.id)} disabled={!tool.visible} title={tool.collapsed ? "Expand tool" : "Collapse tool"}>
                    {tool.collapsed ? "+" : "_"}
                  </button>
                  <button type="button" className="ghost-button icon-button" onClick={() => void handleRemoveTool(tool.id)} disabled={!tool.visible || dashboardLayout.tools.filter((entry) => entry.visible).length <= 1} title="Remove tool">
                    -
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className={`panel claims-health-panel claims-health-panel-${overallClaimsTone}`}>
        <div className="section-heading">
          <div>
            <h3 style={{ margin: 0 }}>Overall Claims Health</h3>
            <div className="muted" style={{ marginTop: 6 }}>
              A single operating view of on-track, in-motion, and needs-support files based on timing, progress, and current file state.
            </div>
          </div>
          <button type="button" className="ghost-button">View All</button>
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

      <div className="dashboard-layout-masonry">
        {(layoutEditMode ? editPreviewTools.filter((tool) => !fullWidthToolIds.has(tool.id)) : mainTools).map(renderDashboardToolCard)}
      </div>
      {fullWidthTools.length ? (
        <div className="dashboard-layout-full">
          {(layoutEditMode ? editPreviewTools.filter((tool) => fullWidthToolIds.has(tool.id)) : fullWidthTools).map(renderDashboardToolCard)}
        </div>
      ) : null}
    </section>
  );
}
