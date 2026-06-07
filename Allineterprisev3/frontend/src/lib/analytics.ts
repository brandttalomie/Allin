import * as XLSX from "xlsx";
import type { ThemeFrequency, UploadAnalyticsSummary, UploadReviewRecord } from "../../../shared/src";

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

function extractPhrases(text: string) {
  const words = extractWords(text);
  const phrases: string[] = [];
  for (let index = 0; index < words.length; index += 1) {
    for (let size = 2; size <= 4; size += 1) {
      if (index + size <= words.length) {
        phrases.push(words.slice(index, index + size).join(" "));
      }
    }
  }
  return phrases;
}

function topThemesFromComments(comments: string[], top = 3): ThemeFrequency[] {
  const map = new Map<string, number>();
  comments.forEach((comment) => {
    extractWords(comment).forEach((word) => {
      map.set(word, (map.get(word) ?? 0) + 1);
    });
    extractPhrases(comment).forEach((phrase) => {
      map.set(phrase, (map.get(phrase) ?? 0) + 2);
    });
  });

  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([label, count]) => ({ label, count }));
}

export function buildCommentCloud(comments: string[], top = 20): ThemeFrequency[] {
  const map = new Map<string, number>();
  comments.forEach((comment) => {
    extractWords(comment).forEach((word) => {
      map.set(word, (map.get(word) ?? 0) + 1);
    });
    extractPhrases(comment).forEach((phrase) => {
      map.set(phrase, (map.get(phrase) ?? 0) + 2);
    });
  });

  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([label, count]) => ({ label, count }));
}

function getCell(row: Record<string, unknown>, names: string[]) {
  const normalized = Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key.toLowerCase().trim(), value]),
  );

  for (const name of names) {
    const match = normalized[name.toLowerCase()];
    if (match !== undefined) {
      return match;
    }
  }
  return "";
}

export function parseWorkbookFile(file: File): Promise<UploadReviewRecord[]> {
  return file.arrayBuffer().then((buffer) => {
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "" });

    return rows.map((row, index) => ({
      qualityScore: Number(getCell(row, ["quality scores", "quality score", "quality"])) || 0,
      managerComment: String(getCell(row, ["manager comments", "manager comment", "manager feedback"])),
      npsScore: Number(getCell(row, ["nps scores", "nps score", "nps"])) || 0,
      customerComment: String(getCell(row, ["customer comments", "customer comment", "survey comment"])),
      monthLabel: String(getCell(row, ["month", "period"])) || `Upload ${index + 1}`,
      reviewerName: String(getCell(row, ["reviewer name", "adjuster", "handler", "user", "username", "employee name"])) || "Unknown reviewer",
      reviewerLogin: String(getCell(row, ["reviewer login", "login", "username", "user login", "okta username"])) || "",
      reviewerEmail: String(getCell(row, ["reviewer email", "email", "user email"])) || "",
      timeToPayDays: Number(getCell(row, ["time to pay", "days to pay", "payment days", "cycle days"])) || 0,
    }));
  });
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
    managerWordCloud: buildCommentCloud(records.map((record) => record.managerComment)),
    customerWordCloud: buildCommentCloud(records.map((record) => record.customerComment)),
  };
}

export function buildSandboxUploadRecords(): UploadReviewRecord[] {
  const monthLabels = ["Apr 25", "May 25", "Jun 25", "Jul 25", "Aug 25", "Sep 25", "Oct 25", "Nov 25", "Dec 25", "Jan 26", "Feb 26", "Mar 26"];
  const positiveManagerComments = [
    "Excellent ownership, clear notes, and strong expectation setting with the insured.",
    "Strong inspection summary and proactive next-step communication kept the file moving.",
    "Very strong file note quality, claim planning, and customer empathy.",
    "Solid customer empathy and strong estimate communication boosted overall handling quality.",
    "Best month yet for note quality, expectation setting, and action-plan follow-through.",
    "Consistent contact cadence and cleaner documentation reduced rework this month.",
  ];
  const negativeManagerComments = [
    "Late contact and weak documentation caused rework and manager escalation.",
    "Coverage explanation was weak and estimate follow-up was delayed.",
    "Missed checklist items and poor diary discipline led to avoidable delays.",
    "Follow-up documentation slipped again and manager intervention was needed on a few files.",
    "Payment explanation was thin and the file stalled between inspection and estimate review.",
    "Customer updates were inconsistent and the handling plan was not documented tightly enough.",
  ];
  const positiveCustomerComments = [
    "Fast communication and clear updates made the process easy to understand.",
    "The adjuster was professional and kept me informed.",
    "Everything was clearly explained and handled quickly.",
    "The process felt organized and I always knew what was happening next.",
    "The adjuster explained the decision clearly and made the process easy.",
    "Fast, clear, professional, and easy to work with from start to finish.",
  ];
  const negativeCustomerComments = [
    "No one called quickly and I had to repeat my story several times.",
    "I did not understand the payment decision and felt the process was slow.",
    "I had to keep asking for updates and the claim took too long.",
    "Communication was decent but the process still felt slower than expected.",
    "I received updates, but they were not always clear.",
    "I was not sure what would happen next and had to keep following up.",
  ];

  function pick<T>(items: T[]) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function clamp(value: number, min: number, max: number) {
    return Math.min(Math.max(value, min), max);
  }

  const reviewers = [
    { reviewerName: "Alex Adjuster", reviewerLogin: "alex.adjuster", reviewerEmail: "alex.adjuster@allin.demo" },
    { reviewerName: "Taylor Bennett", reviewerLogin: "taylor.bennett", reviewerEmail: "taylor.bennett@allin.demo" },
    { reviewerName: "Emma Lawson", reviewerLogin: "emma.lawson", reviewerEmail: "emma.lawson@allin.demo" },
    { reviewerName: "Caleb Nguyen", reviewerLogin: "caleb.nguyen", reviewerEmail: "caleb.nguyen@allin.demo" },
  ];

  return monthLabels.flatMap((monthLabel, index) => {
    const monthlyTilt = Math.sin(index / 2) * 6;
    return Array.from({ length: 4 }, (_, recordIndex) => {
      const positive = Math.random() > 0.42;
      const qualityBase = positive ? 88 : 62;
      const npsBase = positive ? 9 : 5;
      const reviewer = reviewers[(index + recordIndex) % reviewers.length];
      return {
        qualityScore: clamp(Math.round(qualityBase + monthlyTilt + (Math.random() * 10 - 5)), 48, 99),
        managerComment: positive ? pick(positiveManagerComments) : pick(negativeManagerComments),
        npsScore: clamp(Math.round(npsBase + (Math.random() * 2 - 1.2) + (positive ? 0.4 : -0.2)), 1, 10),
        customerComment: positive ? pick(positiveCustomerComments) : pick(negativeCustomerComments),
        monthLabel: monthLabel,
        reviewerName: reviewer.reviewerName,
        reviewerLogin: reviewer.reviewerLogin,
        reviewerEmail: reviewer.reviewerEmail,
        timeToPayDays: clamp(Math.round((positive ? 8 : 17) + Math.random() * 7 + Math.abs(monthlyTilt / 3)), 5, 28),
      };
    });
  });
}
