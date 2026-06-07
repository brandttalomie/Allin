import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  DashboardAnalyticsConfig,
  DashboardSentimentPoint,
  ManagerHint,
  ManagerMetricDefinition,
  ManagerThresholds,
  UploadReviewRecord,
} from "../../../../shared/src";
import { analyzeUploadRecords, buildDashboardMetrics, daysBetween, evaluateClaimFlag, getMetricTone } from "../../platform/backend-analytics";
import { AuditLogService } from "../../platform/audit-log.service";
import { PlatformStateService } from "../../platform/platform-state.service";
import type { ManagerCommentRecord, ManagerTaskRecord } from "../../platform/seed";

@Injectable()
export class ManagerService {
  constructor(
    private readonly platformState: PlatformStateService,
    private readonly auditLog: AuditLogService,
  ) {}

  getThresholds(organizationId: string): ManagerThresholds {
    return structuredClone(this.platformState.getTenant(organizationId).thresholds);
  }

  updateThresholds(organizationId: string, actorUserId: string, next: ManagerThresholds): ManagerThresholds {
    const tenant = this.platformState.getTenant(organizationId);
    tenant.thresholds = structuredClone(next);
    this.recordAudit(organizationId, actorUserId, organizationId, "manager.thresholds.update", "Updated manager thresholds.");
    return structuredClone(tenant.thresholds);
  }

  getHints(organizationId: string): ManagerHint[] {
    return structuredClone(this.platformState.getTenant(organizationId).hints);
  }

  updateHint(organizationId: string, actorUserId: string, hintId: string, body: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const hint = tenant.hints.find((entry) => entry.id === hintId);
    if (!hint) throw new NotFoundException(`Hint ${hintId} not found`);
    hint.body = body.trim();
    hint.updatedAt = new Date().toISOString();
    this.recordAudit(organizationId, actorUserId, hintId, "manager.hint.update", `Updated hint ${hintId}.`);
    return structuredClone(hint);
  }

  getDashboardConfig(organizationId: string): DashboardAnalyticsConfig {
    return structuredClone(this.platformState.getTenant(organizationId).dashboardConfig);
  }

  getDashboardSentimentSeries(organizationId: string): DashboardSentimentPoint[] {
    return structuredClone(this.platformState.getTenant(organizationId).dashboardSentimentSeries);
  }

  updateDashboardSentimentSeries(organizationId: string, actorUserId: string, series: DashboardSentimentPoint[]) {
    const tenant = this.platformState.getTenant(organizationId);
    tenant.dashboardSentimentSeries = structuredClone(series);
    this.recordAudit(organizationId, actorUserId, organizationId, "manager.dashboard-sentiment.update", "Updated dashboard promoter and detractor pulse data.");
    return structuredClone(tenant.dashboardSentimentSeries);
  }

  updateDashboardConfig(organizationId: string, actorUserId: string, config: DashboardAnalyticsConfig) {
    const tenant = this.platformState.getTenant(organizationId);
    tenant.dashboardConfig = structuredClone(config);
    this.recordAudit(organizationId, actorUserId, organizationId, "manager.dashboard-config.update", "Updated dashboard widget configuration.");
    return structuredClone(tenant.dashboardConfig);
  }

  getMetricDefinitions(organizationId: string): ManagerMetricDefinition[] {
    return structuredClone(this.platformState.getTenant(organizationId).metricDefinitions);
  }

  replaceMetricDefinitions(organizationId: string, actorUserId: string, metrics: ManagerMetricDefinition[]) {
    const tenant = this.platformState.getTenant(organizationId);
    tenant.metricDefinitions = structuredClone(metrics);
    this.recordAudit(organizationId, actorUserId, organizationId, "manager.metric-definitions.replace", "Replaced manager metric library.");
    return structuredClone(tenant.metricDefinitions);
  }

  createMetricDefinition(organizationId: string, actorUserId: string, metric: ManagerMetricDefinition) {
    const tenant = this.platformState.getTenant(organizationId);
    tenant.metricDefinitions.unshift(structuredClone(metric));
    this.recordAudit(organizationId, actorUserId, metric.id, "manager.metric-definition.create", `Created metric definition ${metric.label}.`);
    return structuredClone(metric);
  }

  deleteMetricDefinition(organizationId: string, actorUserId: string, metricId: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const before = tenant.metricDefinitions.length;
    tenant.metricDefinitions = tenant.metricDefinitions.filter((metric) => metric.id !== metricId);
    const removed = before !== tenant.metricDefinitions.length;
    this.recordAudit(organizationId, actorUserId, metricId, "manager.metric-definition.delete", `Deleted metric definition ${metricId}.`);
    return { removed };
  }

  getUploadRecords(organizationId: string): UploadReviewRecord[] {
    return structuredClone(this.platformState.getTenant(organizationId).uploadRecords);
  }

  replaceUploadRecords(organizationId: string, actorUserId: string, records: UploadReviewRecord[]) {
    const tenant = this.platformState.getTenant(organizationId);
    tenant.uploadRecords = structuredClone(records);
    this.recordAudit(organizationId, actorUserId, organizationId, "manager.uploads.replace", "Replaced uploaded manager review records.");
    return structuredClone(tenant.uploadRecords);
  }

  getAnalyticsSummary(organizationId: string) {
    return analyzeUploadRecords(this.platformState.getTenant(organizationId).uploadRecords);
  }

  getExceptions(organizationId: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const claims = tenant.claims.filter((claim) => !claim.deletedAt);
    const thresholds = tenant.thresholds;
    return claims
      .map((claim) => {
        const start = claim.assignmentDate || claim.notificationDate || claim.lossDate;
        const contact = daysBetween(start, claim.contactDate);
        const inspection = daysBetween(start, claim.inspectionDate);
        const payment = daysBetween(start, claim.paymentDate);
        return {
          claimId: claim.id,
          claimNumber: claim.claimNumber,
          insuredName: claim.insuredName,
          progress: buildDashboardMetrics([claim], thresholds).avgProgress,
          exceptions: [
            getMetricTone(contact, thresholds.contact.green, thresholds.contact.yellow) === "bad" ? "Contact SLA missed" : null,
            getMetricTone(inspection, thresholds.inspection.green, thresholds.inspection.yellow) === "bad" ? "Inspection SLA missed" : null,
            getMetricTone(payment, thresholds.payment.green, thresholds.payment.yellow) === "bad" ? "Payment SLA missed" : null,
          ].filter(Boolean),
        };
      })
      .filter((entry) => entry.exceptions.length > 0);
  }

  getClaimFlags(organizationId: string) {
    return this.platformState
      .getTenant(organizationId)
      .claims
      .filter((claim) => !claim.deletedAt)
      .map((claim) => ({ claimId: claim.id, claimNumber: claim.claimNumber, insuredName: claim.insuredName, flag: evaluateClaimFlag(claim) }))
      .filter((entry) => entry.flag);
  }

  getComments(organizationId: string): ManagerCommentRecord[] {
    return structuredClone(this.platformState.getTenant(organizationId).comments);
  }

  addComment(organizationId: string, actorUserId: string, target: string, body: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const comment: ManagerCommentRecord = {
      id: `comment-${Date.now()}`,
      organizationId,
      target,
      body,
      createdAt: new Date().toISOString(),
      actorUserId,
    };
    tenant.comments.unshift(comment);
    this.recordAudit(organizationId, actorUserId, comment.id, "manager.comment.create", `Added manager comment for ${target}.`);
    return structuredClone(comment);
  }

  getTasks(organizationId: string): ManagerTaskRecord[] {
    return structuredClone(this.platformState.getTenant(organizationId).tasks);
  }

  addTask(organizationId: string, actorUserId: string, input: Pick<ManagerTaskRecord, "title" | "owner" | "dueDate">) {
    const tenant = this.platformState.getTenant(organizationId);
    const task: ManagerTaskRecord = {
      id: `task-${Date.now()}`,
      organizationId,
      title: input.title,
      owner: input.owner,
      dueDate: input.dueDate,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    tenant.tasks.unshift(task);
    this.recordAudit(organizationId, actorUserId, task.id, "manager.task.create", `Created manager task ${task.title}.`);
    return structuredClone(task);
  }

  toggleTask(organizationId: string, actorUserId: string, taskId: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const task = tenant.tasks.find((entry) => entry.id === taskId);
    if (!task) throw new NotFoundException(`Task ${taskId} not found`);
    task.completed = !task.completed;
    this.recordAudit(organizationId, actorUserId, task.id, "manager.task.toggle", `${task.completed ? "Completed" : "Reopened"} manager task ${task.title}.`);
    return structuredClone(task);
  }

  getAuditLog(organizationId: string) {
    return this.auditLog.getByOrganization(organizationId);
  }

  private recordAudit(organizationId: string, actorUserId: string, entityId: string, action: string, summary: string) {
    this.auditLog.record({
      organizationId,
      actorUserId,
      entityType: "manager",
      entityId,
      action,
      summary,
    });
  }
}
