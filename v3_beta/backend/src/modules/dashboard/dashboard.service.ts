import { Injectable } from "@nestjs/common";
import { analyzeUploadRecords, buildDashboardMetrics, buildDefaultDashboardTools, computeClaimProgress, daysBetween, evaluateClaimFlag, getMetricTone } from "../../platform/backend-analytics";
import { PlatformStateService } from "../../platform/platform-state.service";
import type { UserDashboardLayout } from "../../../../shared/src";

@Injectable()
export class DashboardService {
  constructor(private readonly platformState: PlatformStateService) {}

  private getScopedClaims(organizationId: string, userId: string) {
    const user = this.platformState.getUser(userId);
    const claims = this.platformState.getTenant(organizationId).claims.filter((claim) => !claim.deletedAt);
    if (user.roles.includes("manager") || user.roles.includes("admin")) {
      return claims;
    }
    return claims.filter((claim) => !claim.assignedUserId || claim.assignedUserId === userId);
  }

  private getUserLayout(organizationId: string, userId: string): UserDashboardLayout {
    const tenant = this.platformState.getTenant(organizationId);
    return tenant.userDashboardLayouts[userId] ?? {
      userId,
      tools: buildDefaultDashboardTools(),
      updatedAt: new Date().toISOString(),
    };
  }

  getDashboard(organizationId: string, userId: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const claims = this.getScopedClaims(organizationId, userId);
    const thresholds = tenant.thresholds;
    const troubleClaims = claims.filter((claim) => {
      const start = claim.assignmentDate || claim.notificationDate || claim.lossDate;
      const contactTone = getMetricTone(daysBetween(start, claim.contactDate), thresholds.contact.green, thresholds.contact.yellow);
      const inspectionTone = getMetricTone(daysBetween(start, claim.inspectionDate), thresholds.inspection.green, thresholds.inspection.yellow);
      const paymentTone = getMetricTone(daysBetween(start, claim.paymentDate), thresholds.payment.green, thresholds.payment.yellow);
      return contactTone === "bad" || inspectionTone === "bad" || paymentTone === "bad";
    });

    return {
      claims,
      thresholds,
      uploadRecords: tenant.uploadRecords,
      analyticsConfig: tenant.dashboardConfig,
      sentimentSeries: structuredClone(tenant.dashboardSentimentSeries),
      userDashboardLayout: this.getUserLayout(organizationId, userId),
      metricDefinitions: tenant.metricDefinitions,
      uploadSummary: analyzeUploadRecords(tenant.uploadRecords),
      metrics: buildDashboardMetrics(claims, thresholds),
      troubleClaims,
      claimFlags: claims
        .map((claim) => ({ claimId: claim.id, claimNumber: claim.claimNumber, insuredName: claim.insuredName, flag: evaluateClaimFlag(claim) }))
        .filter((entry) => entry.flag),
      progressDistribution: claims.map((claim) => ({
        claimId: claim.id,
        claimNumber: claim.claimNumber,
        progress: computeClaimProgress(claim),
      })),
    };
  }

  updateUserDashboardLayout(organizationId: string, userId: string, layout: UserDashboardLayout) {
    const tenant = this.platformState.getTenant(organizationId);
    tenant.userDashboardLayouts[userId] = {
      ...layout,
      userId,
      updatedAt: new Date().toISOString(),
    };
    return tenant.userDashboardLayouts[userId];
  }

  updateDashboardSentimentSeries(organizationId: string, series: { label: string; promoters: number; detractors: number }[]) {
    const tenant = this.platformState.getTenant(organizationId);
    tenant.dashboardSentimentSeries = structuredClone(series);
    return structuredClone(tenant.dashboardSentimentSeries);
  }
}
