import type { ClaimStepKey, LossType } from "./claims";

export type MetricKey =
  | "contact"
  | "inspection"
  | "payment"
  | "cycle"
  | "quality"
  | "nps";

export interface MetricThreshold {
  green: number;
  yellow: number;
  target: number;
}

export interface ThresholdPalette {
  green: string;
  yellow: string;
  red: string;
}

export interface ManagerThresholds {
  contact: MetricThreshold;
  inspection: MetricThreshold;
  payment: MetricThreshold;
  cycle: MetricThreshold;
  quality: MetricThreshold;
  nps: MetricThreshold;
  stageMix: MetricThreshold;
  palette: ThresholdPalette;
}

export interface ManagerHint {
  id: string;
  organizationId: string;
  lossType: LossType;
  stepKey: ClaimStepKey;
  body: string;
  updatedAt: string;
}

export interface ManagerSuggestion {
  id: string;
  organizationId: string;
  lossType: LossType;
  stepKey: ClaimStepKey;
  checklistItemKey: string;
  body: string;
  updatedAt: string;
}

export interface FeaturedClaimSetting {
  claimId: string;
  tag: string;
  reason: string;
}

export interface DriverImportResult {
  rank: number;
  driver: string;
  count: number;
}

export interface UploadReviewRecord {
  qualityScore: number;
  managerComment: string;
  npsScore: number;
  customerComment: string;
  monthLabel: string;
  reviewerName: string;
  reviewerLogin: string;
  reviewerEmail: string;
  timeToPayDays: number;
}

export interface ThemeFrequency {
  label: string;
  count: number;
}

export interface UploadAnalyticsSummary {
  topIssues: ThemeFrequency[];
  topStrengths: ThemeFrequency[];
  topDetractorThemes: ThemeFrequency[];
  topPromoterThemes: ThemeFrequency[];
  managerWordCloud: ThemeFrequency[];
  customerWordCloud: ThemeFrequency[];
}

export type DashboardWidgetId =
  | "quality-nps-trend"
  | "quality-driver-mix"
  | "customer-voice-mix";

export type DashboardWidgetChartType = "line" | "bar" | "pie";

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  title: string;
  chartType: DashboardWidgetChartType;
  enabled: boolean;
}

export interface DashboardAnalyticsConfig {
  widgets: DashboardWidgetConfig[];
}

export interface DashboardReminderNote {
  id: string;
  cadence: "weekly" | "monthly";
  title: string;
  body: string;
  audience: "team" | "adjuster" | "system";
  targetUserId?: string;
  targetDisplayName?: string;
  updatedAt: string;
}

export interface DashboardComparisonPoint {
  label: string;
  userTimeToPay: number;
  teamTimeToPay: number;
  userQuality: number;
  teamQuality: number;
}

export interface DashboardSentimentPoint {
  label: string;
  promoters: number;
  detractors: number;
}

export type DashboardToolId =
  | "operational-snapshot"
  | "personal-calendar"
  | "user-vs-team"
  | "team-reminders"
  | "customer-voice"
  | "starred-claims"
  | "needs-review"
  | "adjuster-notes"
  | "promoter-trend"
  | "language-signals";

export interface UserDashboardToolConfig {
  id: DashboardToolId;
  title: string;
  visible: boolean;
  size: "half" | "full";
  collapsed?: boolean;
}

export interface UserDashboardLayout {
  userId: string;
  tools: UserDashboardToolConfig[];
  updatedAt: string;
}

export type ManagerMetricCategory = "sla" | "quality" | "customer" | "workflow" | "financial";

export interface ManagerMetricDefinition {
  id: string;
  label: string;
  category: ManagerMetricCategory;
  description: string;
  target: number;
  green: number;
  yellow: number;
  source: "system" | "manager";
  enabled: boolean;
}
