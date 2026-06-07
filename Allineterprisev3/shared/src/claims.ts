export type LossType = "water" | "wind" | "hail" | "other";
export type ClaimStatus = "open" | "pending" | "closed";
export type ClosureCode = "Payment made" | "Partial denial" | "Denial" | "";
export type ClaimStageTone = "green" | "yellow" | "red";

export type ClaimStepKey =
  | "assignment"
  | "contact"
  | "inspection"
  | "estimate"
  | "resolution";

export type ClaimStepItemKey = string;

export interface CoverageLimits {
  covA: string;
  covB: string;
  covC: string;
  covD: string;
}

export interface ClaimStepItem {
  key: ClaimStepItemKey;
  label: string;
  checked: boolean;
  checkedAt?: string;
}

export interface ClaimStep {
  key: ClaimStepKey;
  label: string;
  description: string;
  notes: string;
  items: ClaimStepItem[];
}

export interface ActionItem {
  id: string;
  text: string;
  dueDate?: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface PinnedNote {
  id: string;
  body: string;
  createdAt: string;
}

export interface ClaimHistoryEntry {
  id: string;
  eventType: string;
  message: string;
  actorUserId?: string;
  createdAt: string;
}

export interface ClaimRecord {
  id: string;
  organizationId: string;
  claimNumber: string;
  policyNumber: string;
  policyInceptionDate: string;
  insuredName: string;
  lossType: LossType;
  policyType: string;
  status: ClaimStatus;
  closureCode: ClosureCode;
  lossDate: string;
  notificationDate: string;
  assignmentDate: string;
  contactDate?: string;
  inspectionDate?: string;
  paymentDate?: string;
  phone: string;
  email: string;
  address: string;
  description: string;
  concerns: string;
  nextAction: string;
  starred: boolean;
  underReview: boolean;
  claimStageOverride?: ClaimStageTone;
  featured: boolean;
  featuredTag?: string;
  featuredReason?: string;
  manualComplete?: boolean;
  limits: CoverageLimits;
  steps: ClaimStep[];
  pinnedNotes: PinnedNote[];
  actionItems: ActionItem[];
  history: ClaimHistoryEntry[];
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IntakeClaimInput {
  insuredName: string;
  claimNumber: string;
  policyNumber: string;
  policyInceptionDate: string;
  lossType: LossType;
  policyType: string;
  status: ClaimStatus;
  lossDate: string;
  notificationDate: string;
  assignmentDate: string;
  contactDate: string;
  inspectionDate: string;
  paymentDate: string;
  phone: string;
  email: string;
  address: string;
  limits: CoverageLimits;
  description: string;
  concerns: string;
  nextAction: string;
  starred: boolean;
  underReview: boolean;
}
