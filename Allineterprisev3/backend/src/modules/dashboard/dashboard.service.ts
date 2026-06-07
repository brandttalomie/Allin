import { Injectable } from "@nestjs/common";
import { analyzeUploadRecords, buildDashboardMetrics, computeClaimProgress, daysBetween, evaluateClaimFlag, getMetricTone } from "../../platform/backend-analytics";
import { PlatformStateService } from "../../platform/platform-state.service";
import type { UserDashboardLayout } from "../../../../shared/src";

@Injectable()
export class DashboardService {
  constructor(private readonly platformState: PlatformStateService) {}

  private getUserLayout(organizationId: string, userId: string): UserDashboardLayout {
    const tenant = this.platformState.getTenant(organizationId);
    return tenant.userDashboardLayouts[userId] ?? {
      userId,
      tools: [
        { id: "operational-snapshot", title: "Operational Snapshot", visible: true, size: "full" },
        { id: "user-vs-team", title: "User Vs Team", visible: true, size: "full" },
        { id: "team-reminders", title: "Team Reminders", visible: true, size: "half" },
        { id: "customer-voice", title: "Customer Voice Mix", visible: true, size: "half" },
        { id: "starred-claims", title: "Starred Claims", visible: true, size: "half" },
        { id: "needs-review", title: "Needs Review", visible: true, size: "half" },
        { id: "claim-stage-mix", title: "Claim Stage Mix", visible: true, size: "half" },
        { id: "promoter-trend", title: "Promoter Trend", visible: true, size: "half" },
        { id: "language-signals", title: "Language Signals", visible: true, size: "full" },
      ],
      updatedAt: new Date().toISOString(),
    };
  }

  getDashboard(organizationId: string, userId: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const claims = tenant.claims.filter((claim) => !claim.deletedAt);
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
