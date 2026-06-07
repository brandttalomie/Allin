import type { ClaimPhotoAssetRecord, ClaimPhotoSummary, ClaimRecord } from "../../../shared/src";
import { getWorkspaceSession } from "./session";

export type ClaimPhotoColorCode = "covered" | "overview" | "excluded";
export type ClaimPhotoManagerRole = "manager" | "supervisor";
export type ClaimPhotoManagerStatus = "pending" | "reviewed" | "approved" | "needs-changes";
export type ClaimPhotoManagerNoteStatus = "approved" | "needs-changes" | "flagged";

export interface ClaimPhotoManagerNote {
  id: string;
  authorName: string;
  authorRole: ClaimPhotoManagerRole;
  timestamp: string;
  content: string;
  status?: ClaimPhotoManagerNoteStatus;
}

export interface ClaimPhotoEntry {
  id: string;
  claimId: string;
  name: string;
  stepLabel: string;
  source: "camera" | "library" | "files";
  markedForQuickReview: boolean;
  addedAt: string;
  caption?: string;
  sandboxSetLabel?: string;
  previewSrc?: string;
  title?: string;
  groupTitle?: string;
  colorCode?: ClaimPhotoColorCode;
  note?: string;
  tags?: string[];
  uploaderName?: string;
  managerNotes?: ClaimPhotoManagerNote[];
  managerStatus?: ClaimPhotoManagerStatus;
  hasUnreadFeedback?: boolean;
  markupData?: string;
  order?: number;
}

const CLAIM_PHOTO_STORAGE_KEY = "allin-claim-photo-entries";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";

function readAllClaimPhotos() {
  if (typeof window === "undefined") return {} as Record<string, ClaimPhotoEntry[]>;
  try {
    const raw = window.localStorage.getItem(CLAIM_PHOTO_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ClaimPhotoEntry[]>) : {};
  } catch {
    return {};
  }
}

function writeAllClaimPhotos(entries: Record<string, ClaimPhotoEntry[]>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CLAIM_PHOTO_STORAGE_KEY, JSON.stringify(entries));
  } catch (error) {
    console.error("Failed to persist claim photos", error);
    throw error;
  }
}

function readSandboxPreference() {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem("claims-os-sandbox-active") === "true";
}

function buildPhotoSummary(entries: ClaimPhotoEntry[]): ClaimPhotoSummary {
  return {
    totalPhotos: entries.length,
    quickReviewPhotos: entries.filter((entry) => entry.markedForQuickReview).length,
    markedUpPhotos: entries.filter((entry) => Boolean(entry.markupData)).length,
    feedbackPhotos: entries.filter((entry) => (entry.managerNotes?.length ?? 0) > 0).length,
    lastUploadedAt: entries[entries.length - 1]?.addedAt,
  };
}

function buildPhotoAssets(entries: ClaimPhotoEntry[]): ClaimPhotoAssetRecord[] {
  return entries.map((entry) => ({
    id: entry.id,
    fileName: entry.name,
    source: entry.source,
    stepLabel: entry.stepLabel,
    title: entry.title,
    groupTitle: entry.groupTitle,
    colorCode: entry.colorCode,
    markedForQuickReview: entry.markedForQuickReview,
    uploaderName: entry.uploaderName,
    managerStatus: entry.managerStatus,
    hasMarkup: Boolean(entry.markupData),
    hasManagerFeedback: (entry.managerNotes?.length ?? 0) > 0,
    addedAt: entry.addedAt,
    order: entry.order,
  }));
}

async function syncClaimPhotoRollup(claimId: string, entries: ClaimPhotoEntry[]) {
  if (typeof window === "undefined" || !claimId || readSandboxPreference()) return;
  try {
    const session = getWorkspaceSession();
    await fetch(`${API_BASE_URL}/api/claims/${claimId}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-User-Id": session.userId,
        "X-Org-Id": session.organizationId,
      },
      body: JSON.stringify({
        photoSummary: buildPhotoSummary(entries),
        photoAssets: buildPhotoAssets(entries),
      }),
    });
  } catch {
    // Keep photo management working locally even if backend sync is unavailable.
  }
}

export function getClaimPhotoEntries(claimId: string) {
  if (!claimId) return [] as ClaimPhotoEntry[];
  const allEntries = readAllClaimPhotos();
  return [...(allEntries[claimId] ?? [])].sort((left, right) => {
    const leftOrder = typeof left.order === "number" ? left.order : Number.MAX_SAFE_INTEGER;
    const rightOrder = typeof right.order === "number" ? right.order : Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return new Date(right.addedAt).getTime() - new Date(left.addedAt).getTime();
  });
}

export function saveClaimPhotoEntries(claimId: string, entries: ClaimPhotoEntry[]) {
  if (!claimId) return;
  const allEntries = readAllClaimPhotos();
  allEntries[claimId] = entries;
  writeAllClaimPhotos(allEntries);
  void syncClaimPhotoRollup(claimId, entries);
}

export function appendClaimPhotoEntries(
  claimId: string,
  files: Array<{
    name: string;
    source: ClaimPhotoEntry["source"];
    stepLabel: string;
    previewSrc?: string;
    caption?: string;
    title?: string;
    groupTitle?: string;
    uploaderName?: string;
  }>,
) {
  if (!claimId || files.length === 0) return [] as ClaimPhotoEntry[];
  const currentEntries = getClaimPhotoEntries(claimId);
  const nextEntries = [
    ...currentEntries,
    ...files.map((file, index) => ({
      id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
      claimId,
      name: file.name,
      source: file.source,
      stepLabel: file.stepLabel,
      markedForQuickReview: true,
      addedAt: new Date().toISOString(),
      caption: file.caption,
      previewSrc: file.previewSrc,
      title: file.title,
      groupTitle: file.groupTitle,
      uploaderName: file.uploaderName,
      managerStatus: "pending" as const,
      order: currentEntries.length + index,
    })),
  ];
  saveClaimPhotoEntries(claimId, nextEntries);
  return nextEntries;
}

export function updateClaimPhotoEntry(claimId: string, photoId: string, updates: Partial<ClaimPhotoEntry>) {
  if (!claimId || !photoId) return [] as ClaimPhotoEntry[];
  const nextEntries = getClaimPhotoEntries(claimId).map((entry) => (
    entry.id === photoId
      ? { ...entry, ...updates }
      : entry
  ));
  saveClaimPhotoEntries(claimId, nextEntries);
  return nextEntries;
}

export function reorderClaimPhotoEntries(claimId: string, orderedPhotoIds: string[]) {
  if (!claimId || orderedPhotoIds.length === 0) return [] as ClaimPhotoEntry[];
  const currentEntries = getClaimPhotoEntries(claimId);
  const entryMap = new Map(currentEntries.map((entry) => [entry.id, entry]));
  const reorderedEntries: ClaimPhotoEntry[] = [];
  orderedPhotoIds.forEach((photoId, index) => {
    const entry = entryMap.get(photoId);
    if (entry) {
      reorderedEntries.push({ ...entry, order: index });
    }
  });

  if (reorderedEntries.length !== currentEntries.length) {
    currentEntries
      .filter((entry) => !orderedPhotoIds.includes(entry.id))
      .forEach((entry, index) => reorderedEntries.push({ ...entry, order: reorderedEntries.length + index }));
  }

  saveClaimPhotoEntries(claimId, reorderedEntries);
  return reorderedEntries;
}

export function toggleClaimPhotoQuickReview(claimId: string, photoId: string) {
  if (!claimId || !photoId) return [] as ClaimPhotoEntry[];
  const nextEntries = getClaimPhotoEntries(claimId).map((entry) =>
    entry.id === photoId
      ? { ...entry, markedForQuickReview: !entry.markedForQuickReview }
      : entry,
  );
  saveClaimPhotoEntries(claimId, nextEntries);
  return nextEntries;
}

export function clearAllClaimPhotoEntries() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CLAIM_PHOTO_STORAGE_KEY);
}

const SANDBOX_FIELD_PHOTO_TEMPLATES = [
  { name: "01-front-elevation-overview.jpg", stepLabel: "Initial site inspection", quick: true },
  { name: "02-address-verification.jpg", stepLabel: "Initial site inspection", quick: false },
  { name: "03-main-damage-overview.jpg", stepLabel: "Document damage extent", quick: true },
  { name: "04-ceiling-water-stain-closeup.jpg", stepLabel: "Document damage extent", quick: true },
  { name: "05-flooring-moisture-area.jpg", stepLabel: "Document damage extent", quick: false },
  { name: "06-cabinet-and-trim-detail.jpg", stepLabel: "Document damage extent", quick: false },
  { name: "07-mechanical-source-area.jpg", stepLabel: "Review policy coverage", quick: false },
  { name: "08-serial-number-reference.jpg", stepLabel: "Collect supporting documents", quick: true },
  { name: "09-final-room-perspective.jpg", stepLabel: "Review with senior adjuster", quick: true },
] as const;

const CURATED_SANDBOX_PHOTO_SETS = [
  {
    id: "curated-set-a",
    label: "Provided Set A",
    photos: [
      { name: "01-front-quarter-vehicle-impact.jpg", stepLabel: "Initial site inspection", quick: true, caption: "Vehicle front quarter impact and lighting damage." },
      { name: "02-wind-lifted-roof-shingles.jpg", stepLabel: "Document damage extent", quick: true, caption: "Roof surface with lifted or missing shingles." },
      { name: "03-standing-water-basement.jpg", stepLabel: "Document damage extent", quick: true, caption: "Standing water and lower-wall saturation in basement." },
      { name: "04-fire-char-interior-burn-room.jpg", stepLabel: "Document damage extent", quick: false, caption: "Severe fire and smoke damage inside a burned room." },
      { name: "05-tree-impact-front-elevation.jpg", stepLabel: "Initial site inspection", quick: true, caption: "Tree impact resting across the front elevation." },
      { name: "06-ceiling-water-stain-room-overview.jpg", stepLabel: "Document damage extent", quick: true, caption: "Ceiling staining and lower-wall moisture damage in room." },
      { name: "07-rollover-heavy-vehicle-loss.jpg", stepLabel: "Review with senior adjuster", quick: false, caption: "Major vehicle rollover and roadway debris field." },
      { name: "08-wall-moisture-intrusion-closeup.jpg", stepLabel: "Collect supporting documents", quick: false, caption: "Wall deterioration and moisture intrusion closeup." },
      { name: "09-solar-panel-field-reference.jpg", stepLabel: "Collect supporting documents", quick: false, caption: "Exterior reference view of solar panel installation." },
    ],
  },
  {
    id: "curated-set-b",
    label: "Provided Set B",
    photos: [
      { name: "01-drying-equipment-room-overview.jpg", stepLabel: "Initial site inspection", quick: true, caption: "Drying equipment staged in stripped room for mitigation." },
      { name: "02-kitchen-mitigation-equipment.jpg", stepLabel: "Document damage extent", quick: false, caption: "Air movers and dehumidifier positioned in kitchen area." },
      { name: "03-hallway-drying-lineup.jpg", stepLabel: "Document damage extent", quick: false, caption: "Hallway lined with active drying equipment after water loss." },
      { name: "04-open-wall-drying-progress.jpg", stepLabel: "Document damage extent", quick: true, caption: "Open wall cavities and drying equipment during mitigation progress." },
      { name: "05-wall-cavity-fan-closeup.jpg", stepLabel: "Collect supporting documents", quick: false, caption: "Close view of exposed framing and fan placement." },
      { name: "06-room-corner-equipment-setup.jpg", stepLabel: "Document damage extent", quick: false, caption: "Corner view showing mitigation setup and stripped lower walls." },
      { name: "07-large-room-drying-overview.jpg", stepLabel: "Initial site inspection", quick: true, caption: "Wide room overview with hoses and drying equipment in place." },
      { name: "08-sink-base-cabinet-mitigation.jpg", stepLabel: "Collect supporting documents", quick: false, caption: "Sink and cabinet area with nearby drying equipment." },
      { name: "09-final-mitigation-room-reference.jpg", stepLabel: "Review with senior adjuster", quick: true, caption: "Final wide reference view of drying setup across the room." },
    ],
  },
  {
    id: "curated-set-c",
    label: "Provided Set C",
    photos: [
      { name: "01-fire-living-room-overview.jpg", stepLabel: "Initial site inspection", quick: true, caption: "Wide living room view showing full fire and soot damage." },
      { name: "02-fire-kitchen-overview.jpg", stepLabel: "Document damage extent", quick: true, caption: "Kitchen overview with severe burn and smoke damage." },
      { name: "03-fire-attic-or-upper-room.jpg", stepLabel: "Document damage extent", quick: false, caption: "Upper room with structural charring and debris." },
      { name: "04-fire-bedroom-damage.jpg", stepLabel: "Document damage extent", quick: true, caption: "Bedroom fire damage with mattress and wall charring." },
      { name: "05-fire-hallway-perspective.jpg", stepLabel: "Initial site inspection", quick: false, caption: "Hallway perspective showing smoke spread and structural damage." },
      { name: "06-fire-bath-damage.jpg", stepLabel: "Collect supporting documents", quick: false, caption: "Bathroom fixtures and surfaces impacted by heat and soot." },
      { name: "07-fire-kitchen-secondary-angle.jpg", stepLabel: "Document damage extent", quick: true, caption: "Secondary kitchen angle for appliance and cabinet loss." },
      { name: "08-fire-laundry-or-utility-area.jpg", stepLabel: "Collect supporting documents", quick: false, caption: "Utility area with smoke residue and burned contents." },
      { name: "09-fire-living-space-final-reference.jpg", stepLabel: "Review with senior adjuster", quick: true, caption: "Final room reference showing overall loss severity." },
    ],
  },
] as const;

function randomFromArray<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)];
}

function createPhotoPreviewSvg(title: string, subtitle: string, accent = "#2563eb") {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e5eefc" />
          <stop offset="100%" stop-color="#c9d7f7" />
        </linearGradient>
      </defs>
      <rect width="1200" height="900" fill="url(#g)" />
      <rect x="52" y="52" width="1096" height="796" rx="34" fill="#f8fbff" stroke="${accent}" stroke-opacity="0.25" stroke-width="8" />
      <rect x="96" y="96" width="1008" height="520" rx="26" fill="${accent}" fill-opacity="0.09" />
      <circle cx="172" cy="172" r="34" fill="${accent}" fill-opacity="0.18" />
      <path d="M150 470 L350 290 L510 420 L700 230 L940 490" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="96" y="694" font-family="Segoe UI, Arial, sans-serif" font-size="56" font-weight="700" fill="#122449">${title}</text>
      <text x="96" y="756" font-family="Segoe UI, Arial, sans-serif" font-size="30" fill="#51607a">${subtitle}</text>
    </svg>
  `;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function seedSandboxClaimPhotos(claims: ClaimRecord[]) {
  if (typeof window === "undefined") return;
  const seededEntries: Record<string, ClaimPhotoEntry[]> = {};
  const assignedAdjusters = Array.from(new Set(claims.map((claim) => claim.assignedUserId).filter(Boolean))) as string[];
  const curatedAdjusterId = assignedAdjusters.length ? randomFromArray(assignedAdjusters) : "";
  const curatedSet = CURATED_SANDBOX_PHOTO_SETS.length ? randomFromArray(CURATED_SANDBOX_PHOTO_SETS) : null;

  claims.forEach((claim, claimIndex) => {
    const templates = claim.assignedUserId === curatedAdjusterId && curatedSet
      ? curatedSet.photos
      : SANDBOX_FIELD_PHOTO_TEMPLATES;

    seededEntries[claim.id] = templates.map((template, index) => ({
      id: `sandbox-photo-${claim.id}-${index + 1}`,
      claimId: claim.id,
      name: template.name,
      stepLabel: template.stepLabel,
      source: index % 3 === 0 ? "camera" : index % 3 === 1 ? "library" : "files",
      markedForQuickReview: template.quick,
      addedAt: new Date(Date.now() - (claimIndex * 9 + index) * 60_000).toISOString(),
      caption: "caption" in template ? template.caption : undefined,
      sandboxSetLabel: claim.assignedUserId === curatedAdjusterId && curatedSet ? curatedSet.label : undefined,
      title: template.name.replace(/\.jpg$/i, "").replace(/-/g, " "),
      uploaderName: claim.assignedDisplayName ?? "ALLin Sandbox",
      colorCode: template.quick ? "covered" : undefined,
      managerStatus: template.quick ? "reviewed" : "pending",
      previewSrc: createPhotoPreviewSvg(
        template.name.replace(/\.jpg$/i, "").replace(/-/g, " "),
        "caption" in template && template.caption ? template.caption : template.stepLabel,
      ),
      order: index,
    }));
  });

  writeAllClaimPhotos(seededEntries);
}
