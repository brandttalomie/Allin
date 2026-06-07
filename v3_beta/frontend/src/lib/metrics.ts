import type { ClaimRecord, ManagerThresholds } from "../../../shared/src";

export type ClaimHealthTone = "green" | "yellow" | "red";

export interface ClaimHealthEvaluation {
  tone: ClaimHealthTone;
  score: number;
  reasons: string[];
}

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
  const inTrouble = openClaims.filter((claim) => evaluateClaimHealth(claim, thresholds).tone === "red");

  return {
    openClaims: openClaims.length,
    avgProgress,
    starredClaims: claims.filter((claim) => claim.starred).length,
    featuredClaims: claims.filter((claim) => claim.featured).length,
    inTroubleClaims: inTrouble.length,
  };
}

export function evaluateClaimHealth(
  claim: ClaimRecord,
  thresholds: ManagerThresholds,
  today = new Date().toISOString().slice(0, 10),
): ClaimHealthEvaluation {
  if (claim.claimStageOverride) {
    return {
      tone: claim.claimStageOverride,
      score: claim.claimStageOverride === "green" ? 92 : claim.claimStageOverride === "yellow" ? 68 : 34,
      reasons: [`Manager override set to ${claim.claimStageOverride}.`],
    };
  }

  const startDate = claim.assignmentDate || claim.notificationDate || claim.lossDate;
  const notificationDate = claim.notificationDate || claim.lossDate;
  const progress = computeClaimProgress(claim);
  const reasons: string[] = [];
  let score = 100;
  let tone: ClaimHealthTone = "green";

  const ageSinceNotice = daysBetween(notificationDate, today) ?? 0;
  const contactAge = claim.contactDate
    ? daysBetween(startDate, claim.contactDate) ?? 0
    : daysBetween(startDate, today) ?? 0;
  const inspectionAge = claim.inspectionDate
    ? daysBetween(startDate, claim.inspectionDate) ?? 0
    : daysBetween(startDate, today) ?? 0;
  const postInspectionAge = claim.inspectionDate
    ? claim.paymentDate
      ? daysBetween(claim.inspectionDate, claim.paymentDate) ?? 0
      : daysBetween(claim.inspectionDate, today) ?? 0
    : null;
  const cycleAge = claim.status === "closed"
    ? daysBetween(startDate, claim.paymentDate || today) ?? 0
    : daysBetween(startDate, today) ?? 0;

  function markYellow(points: number, reason: string) {
    score -= points;
    if (tone === "green") tone = "yellow";
    reasons.push(reason);
  }

  function markRed(points: number, reason: string) {
    score -= points;
    tone = "red";
    reasons.push(reason);
  }

  if (contactAge > thresholds.contact.yellow) {
    markRed(18, claim.contactDate ? "Initial contact happened outside the target window." : "Initial contact is overdue.");
  } else if (contactAge > thresholds.contact.green) {
    markYellow(9, claim.contactDate ? "Initial contact slipped past the green target." : "Initial contact is approaching overdue.");
  }

  if (inspectionAge > thresholds.inspection.yellow) {
    markRed(18, claim.inspectionDate ? "Inspection occurred outside the target window." : "Inspection timing is overdue.");
  } else if (inspectionAge > thresholds.inspection.green) {
    markYellow(9, claim.inspectionDate ? "Inspection slipped past the green target." : "Inspection timing needs attention.");
  }

  if (postInspectionAge !== null) {
    if (postInspectionAge > thresholds.payment.yellow) {
      markRed(18, claim.paymentDate ? "Payment resolution happened too long after inspection." : "Payment or resolution is overdue after inspection.");
    } else if (postInspectionAge > thresholds.payment.green) {
      markYellow(9, claim.paymentDate ? "Payment resolution slipped past the green post-inspection target." : "Payment or resolution is drifting after inspection.");
    }
  }

  if (cycleAge > thresholds.cycle.yellow && claim.status !== "closed") {
    markRed(20, "Overall cycle age is outside the supported claim window.");
  } else if (cycleAge > thresholds.cycle.green && claim.status !== "closed") {
    markYellow(10, "Overall cycle age is moving beyond the green target.");
  }

  if (ageSinceNotice > thresholds.contact.green && progress < 20) {
    markYellow(8, "Workflow progress is too light for the age of the claim.");
  }

  if (claim.inspectionDate && !claim.paymentDate && progress < 55) {
    markYellow(8, "The claim has been inspected but workflow progress still looks thin.");
  }

  if (cycleAge > thresholds.cycle.green && progress < 60 && claim.status !== "closed") {
    markYellow(10, "Overall progress is behind the age of the claim.");
  }

  if (claim.status === "closed" && score > 40) {
    score = Math.max(score, 88);
  }

  return {
    tone,
    score: Math.max(12, Math.min(100, score)),
    reasons: reasons.length ? reasons : ["Claim is moving within the expected handling rhythm."],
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
