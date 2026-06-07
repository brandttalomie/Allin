import type { ClaimRecord, ManagerThresholds } from "../../../shared/src";

export function daysBetween(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const a = new Date(start + "T00:00:00");
  const b = new Date(end + "T00:00:00");
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function computeClaimProgress(claim: ClaimRecord): number {
  if (!claim.steps.length) return 0;
  const total = claim.steps.reduce((sum, step) => sum + step.items.length, 0);
  const checked = claim.steps.reduce(
    (sum, step) => sum + step.items.filter((item) => item.checked).length,
    0,
  );
  return total ? Math.round((checked / total) * 100) : 0;
}

export function getMetricTone(value: number | null, green: number, yellow: number, lowerIsBetter = true) {
  if (value === null) return "warn";
  if (lowerIsBetter) {
    if (value <= green) return "ok";
    if (value <= yellow) return "warn";
    return "bad";
  }
  if (value >= green) return "ok";
  if (value >= yellow) return "warn";
  return "bad";
}

export function buildDashboardMetrics(claims: ClaimRecord[], thresholds: ManagerThresholds) {
  const openClaims = claims.filter((claim) => claim.status !== "closed");
  const avgProgress = openClaims.length
    ? Math.round(openClaims.reduce((sum, claim) => sum + computeClaimProgress(claim), 0) / openClaims.length)
    : 0;
  const inTrouble = openClaims.filter((claim) => {
    const start = claim.assignmentDate || claim.notificationDate || claim.lossDate;
    const contact = daysBetween(start, claim.contactDate);
    const inspection = daysBetween(start, claim.inspectionDate);
    const payment = daysBetween(start, claim.paymentDate);
    return (
      getMetricTone(contact, thresholds.contact.green, thresholds.contact.yellow) === "bad" ||
      getMetricTone(inspection, thresholds.inspection.green, thresholds.inspection.yellow) === "bad" ||
      getMetricTone(payment, thresholds.payment.green, thresholds.payment.yellow) === "bad"
    );
  });

  return {
    openClaims: openClaims.length,
    avgProgress,
    starredClaims: claims.filter((claim) => claim.starred).length,
    featuredClaims: claims.filter((claim) => claim.featured).length,
    inTroubleClaims: inTrouble.length,
  };
}

export function evaluateClaimFlag(claim: Pick<ClaimRecord, "policyInceptionDate" | "lossDate">) {
  if (!claim.policyInceptionDate || !claim.lossDate) {
    return null;
  }

  const inception = new Date(`${claim.policyInceptionDate}T00:00:00`);
  const loss = new Date(`${claim.lossDate}T00:00:00`);
  const diffDays = Math.round((loss.getTime() - inception.getTime()) / 86400000);

  if (diffDays < 0) {
    return {
      level: 3,
      color: "red",
      reason: "Loss occurred prior to policy coverage",
    };
  }

  if (diffDays <= 7) {
    return {
      level: 2,
      color: "yellow",
      reason: "Policy inception occurred within 7 days of loss",
    };
  }

  if (diffDays <= 30) {
    return {
      level: 1,
      color: "green",
      reason: "Policy inception occurred within 30 days of loss",
    };
  }

  return null;
}
