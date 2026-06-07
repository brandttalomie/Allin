import type {
  ClaimRecord,
  ClaimStep,
  ClaimStepItemKey,
  DashboardAnalyticsConfig,
  UserDashboardLayout,
  ManagerMetricDefinition,
  ManagerThresholds,
  ThemeFrequency,
  UploadAnalyticsSummary,
  UploadReviewRecord,
} from "../../../shared/src";

const stopWords = new Set([
  "the", "and", "for", "with", "that", "this", "from", "were", "was", "have", "has",
  "had", "into", "their", "them", "they", "claim", "claims", "customer", "manager",
  "file", "note", "notes", "about", "after", "before", "during", "when", "what",
  "your", "just", "more", "than", "very", "into", "over", "under", "there", "here",
]);

function extractWords(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 3 && !stopWords.has(word));
}

function topThemesFromComments(comments: string[], top = 3): ThemeFrequency[] {
  const map = new Map<string, number>();
  comments.forEach((comment) => {
    extractWords(comment).forEach((word) => {
      map.set(word, (map.get(word) ?? 0) + 1);
    });
  });

  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([label, count]) => ({ label, count }));
}

function buildWordCloud(comments: string[], top = 20): ThemeFrequency[] {
  const map = new Map<string, number>();
  comments.forEach((comment) => {
    extractWords(comment).forEach((word) => {
      map.set(word, (map.get(word) ?? 0) + 1);
    });
  });

  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([label, count]) => ({ label, count }));
}

export function analyzeUploadRecords(records: UploadReviewRecord[]): UploadAnalyticsSummary {
  const lowQuality = records.filter((record) => record.qualityScore > 0 && record.qualityScore < 70);
  const highQuality = records.filter((record) => record.qualityScore >= 90);
  const detractors = records.filter((record) => record.npsScore >= 0 && record.npsScore <= 6);
  const promoters = records.filter((record) => record.npsScore >= 9);

  return {
    topIssues: topThemesFromComments(lowQuality.map((record) => record.managerComment)),
    topStrengths: topThemesFromComments(highQuality.map((record) => record.managerComment)),
    topDetractorThemes: topThemesFromComments(detractors.map((record) => record.customerComment)),
    topPromoterThemes: topThemesFromComments(promoters.map((record) => record.customerComment)),
    managerWordCloud: buildWordCloud(records.map((record) => record.managerComment)),
    customerWordCloud: buildWordCloud(records.map((record) => record.customerComment)),
  };
}

export function daysBetween(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const a = new Date(`${start}T00:00:00`);
  const b = new Date(`${end}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function computeClaimProgress(claim: ClaimRecord): number {
  if (!claim.steps.length) return 0;
  const total = claim.steps.reduce((sum, step) => sum + step.items.length, 0);
  const checked = claim.steps.reduce((sum, step) => sum + step.items.filter((item) => item.checked).length, 0);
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

  if (diffDays < 0) return { level: 3, color: "red", reason: "Loss occurred prior to policy coverage" } as const;
  if (diffDays <= 7) return { level: 2, color: "yellow", reason: "Policy inception occurred within 7 days of loss" } as const;
  if (diffDays <= 30) return { level: 1, color: "green", reason: "Policy inception occurred within 30 days of loss" } as const;
  return null;
}

export function buildGeneratedNote(
  claim: ClaimRecord,
  cannedPhrases: Record<ClaimStepItemKey, string>,
  noteTemplate: { intro: string; transition: string; closing: string },
) {
  const notesSection = claim.pinnedNotes.map((note) => note.body).join(" ");
  const planSection = claim.actionItems
    .map((item) => `${item.completed ? "Completed" : "Open"} action: ${item.text}${item.dueDate ? ` due ${item.dueDate}` : ""}.`)
    .join(" ");
  const stepParagraphs = claim.steps
    .map((step) => {
      const completedItems = step.items
        .filter((item) => item.checked)
        .map((item) => sentenceCase(cannedPhrases[item.key] ?? item.label));
      const stepNotes = step.notes.trim() ? sentenceCase(step.notes.trim()) : "";
      const stepContent = [...completedItems, stepNotes].filter(Boolean).join(" ");
      return stepContent ? `${step.label}: ${stepContent}` : "";
    })
    .filter(Boolean);

  const paragraphs = [
    [noteTemplate.intro, noteTemplate.transition].filter(Boolean).join(" ").trim(),
    stepParagraphs.length ? stepParagraphs.join("\n\n") : "Claim workflow: Initial handling plan created from intake.",
    notesSection ? `Pinned notes: ${sentenceCase(notesSection)}` : "",
    planSection ? `Action plan: ${sentenceCase(planSection)}` : "",
    sentenceCase(`Insured concern focus: ${claim.concerns}`),
    sentenceCase(`Next action: ${claim.nextAction}`),
    noteTemplate.closing,
  ].filter(Boolean);

  return paragraphs.join("\n\n").replace(/[ \t]+/g, " ").trim();
}

export function buildDefaultSteps(): ClaimStep[] {
  return [
    {
      key: "assignment",
      label: "Assignment & Coverage Setup",
      description: "Establish ownership of the file and confirm policy information.",
      notes: "",
      items: [
        { key: "ack-assignment", label: "Reviewed assignment and policy summary", checked: false },
        { key: "verify-coverages", label: "Verified applicable coverages and limits", checked: false },
        { key: "set-plan", label: "Set handling plan and immediate next steps", checked: false },
      ],
    },
    {
      key: "contact",
      label: "Initial Contact",
      description: "Document contact efforts and initial claim discussion.",
      notes: "",
      items: [
        { key: "attempt-contact", label: "Attempted or completed initial contact", checked: false },
        { key: "discussed-process", label: "Explained claim process and next steps", checked: false },
        { key: "captured-concerns", label: "Captured insured concerns or expectations", checked: false },
      ],
    },
    {
      key: "inspection",
      label: "Inspection & Damage Review",
      description: "Capture what was observed in the field.",
      notes: "",
      items: [
        { key: "scheduled-inspection", label: "Scheduled or completed inspection", checked: false },
        { key: "converge-updated", label: "Added claim into Converge after phone-set inspection", checked: false },
        { key: "documented-damages", label: "Documented damages and affected areas", checked: false },
        { key: "requested-support", label: "Requested photos, invoices, or supporting documents", checked: false },
      ],
    },
    {
      key: "estimate",
      label: "Estimate & Evaluation",
      description: "Review estimate quality and communicate scope decisions.",
      notes: "",
      items: [
        { key: "reviewed-estimate", label: "Reviewed estimate and supporting documents", checked: false },
        { key: "identified-gaps", label: "Identified gaps, supplements, or questions", checked: false },
      ],
    },
    {
      key: "resolution",
      label: "Resolution & Closure",
      description: "Finalize communication, payment, and closure readiness.",
      notes: "",
      items: [
        { key: "communicated-eval", label: "Communicated evaluation with insured", checked: false },
        { key: "coverage-discussed", label: "Discussed any coverage limitations or denials", checked: false },
        { key: "payment-status", label: "Explained payment status or next payment steps", checked: false },
        { key: "closure-ready", label: "Confirmed claim is ready for closure", checked: false },
      ],
    },
  ];
}

export function sentenceCase(text: string) {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  const normalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return /[.!?]$/.test(normalized) ? normalized : `${normalized}.`;
}

export function buildDefaultDashboardConfig(): DashboardAnalyticsConfig {
  return {
    widgets: [
      { id: "quality-nps-trend", title: "Quality vs NPS Trend", chartType: "line", enabled: true },
      { id: "quality-driver-mix", title: "Quality Driver Mix", chartType: "bar", enabled: true },
      { id: "customer-voice-mix", title: "Customer Voice Mix", chartType: "pie", enabled: true },
    ],
  };
}

export function buildDefaultDashboardTools(): UserDashboardLayout["tools"] {
  return [
    { id: "operational-snapshot", title: "Operational Snapshot", visible: true, size: "full", collapsed: false },
    { id: "team-reminders", title: "Team Reminders", visible: true, size: "full", collapsed: false },
    { id: "user-vs-team", title: "User Vs Team", visible: true, size: "full", collapsed: false },
    { id: "starred-claims", title: "Starred Claims", visible: true, size: "full", collapsed: false },
    { id: "customer-voice", title: "Action Focus", visible: true, size: "half", collapsed: false },
    { id: "needs-review", title: "Needs Review", visible: true, size: "full", collapsed: false },
    { id: "promoter-trend", title: "Customer Satisfaction Trend", visible: true, size: "half", collapsed: false },
    { id: "adjuster-notes", title: "Manager Notes", visible: true, size: "half", collapsed: false },
    { id: "language-signals", title: "Language Signals", visible: true, size: "full", collapsed: true },
  ];
}

export function buildDefaultMetricDefinitions(): ManagerMetricDefinition[] {
  return [
    {
      id: "metric-contact-sla",
      label: "Initial Contact SLA",
      category: "sla",
      description: "Tracks how quickly the handler makes first contact after assignment.",
      target: 1,
      green: 1,
      yellow: 2,
      source: "system",
      enabled: true,
    },
    {
      id: "metric-inspection-sla",
      label: "Inspection Timing",
      category: "sla",
      description: "Measures how quickly inspections are scheduled or completed.",
      target: 3,
      green: 2,
      yellow: 4,
      source: "system",
      enabled: true,
    },
    {
      id: "metric-payment-cycle",
      label: "Payment Cycle",
      category: "financial",
      description: "Monitors elapsed time from assignment to payment issuance.",
      target: 7,
      green: 5,
      yellow: 10,
      source: "system",
      enabled: true,
    },
    {
      id: "metric-quality-score",
      label: "Quality Score",
      category: "quality",
      description: "Uses uploaded review data to track claim handling quality trends.",
      target: 85,
      green: 90,
      yellow: 75,
      source: "system",
      enabled: true,
    },
  ];
}
