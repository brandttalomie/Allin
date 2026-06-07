import { Injectable, NotFoundException } from "@nestjs/common";
import type { ClaimRecord, ClaimStepKey, IntakeClaimInput } from "../../../../shared/src";
import { buildDefaultSteps, buildGeneratedNote } from "../../platform/backend-analytics";
import { AuditLogService } from "../../platform/audit-log.service";
import { PlatformStateService } from "../../platform/platform-state.service";

@Injectable()
export class ClaimsService {
  constructor(
    private readonly platformState: PlatformStateService,
    private readonly auditLog: AuditLogService,
  ) {}

  private getScopedClaims(organizationId: string, userId: string) {
    const user = this.platformState.getUser(userId);
    const claims = this.platformState.getTenant(organizationId).claims;
    if (user.roles.includes("manager") || user.roles.includes("admin")) {
      return claims;
    }
    return claims.filter((claim) => !claim.assignedUserId || claim.assignedUserId === userId);
  }

  getAll(organizationId: string, userId: string, mode: "active" | "stored" | "deleted" | "all" = "active"): ClaimRecord[] {
    const claims = this.getScopedClaims(organizationId, userId);
    if (mode === "deleted") return structuredClone(claims.filter((claim) => Boolean(claim.deletedAt)));
    if (mode === "stored") return structuredClone(claims.filter((claim) => claim.status === "closed" && !claim.deletedAt));
    if (mode === "all") return structuredClone(claims);
    return structuredClone(claims.filter((claim) => !claim.deletedAt));
  }

  getById(organizationId: string, userId: string, claimId: string): ClaimRecord {
    const claim = this.findClaim(organizationId, claimId, userId);
    return structuredClone(claim);
  }

  create(organizationId: string, actorUserId: string, input: IntakeClaimInput): ClaimRecord {
    const tenant = this.platformState.getTenant(organizationId);
    const actor = this.platformState.getUser(actorUserId);
    const now = new Date().toISOString();
    const claim: ClaimRecord = {
      id: `claim-${Date.now()}`,
      organizationId,
      assignedUserId: input.assignedUserId || actorUserId,
      assignedDisplayName: input.assignedDisplayName || `${actor.firstName} ${actor.lastName}`,
      claimNumber: input.claimNumber || `DRAFT-${Date.now()}`,
      policyNumber: input.policyNumber || "Pending",
      policyInceptionDate: input.policyInceptionDate || "",
      insuredName: input.insuredName || "Pending insured",
      lossType: input.lossType,
      policyType: input.policyType || "Pending",
      status: input.status,
      closureCode: "",
      lossDate: input.lossDate,
      notificationDate: input.notificationDate,
      assignmentDate: input.assignmentDate,
      contactDate: input.contactDate || "",
      inspectionDate: input.inspectionDate || "",
      paymentDate: input.paymentDate || "",
      phone: input.phone || "Pending",
      email: input.email || "Pending",
      address: input.address || "Pending",
      description: input.description || "Pending description",
      concerns: input.concerns || "Pending concerns",
      nextAction: input.nextAction || "Set next action",
      starred: input.starred,
      underReview: input.underReview,
      featured: false,
      limits: input.limits,
      steps: buildDefaultSteps(),
      pinnedNotes: [],
      actionItems: input.nextAction
        ? [
            {
              id: `action-${Date.now()}`,
              text: input.nextAction,
              dueDate: input.inspectionDate || input.contactDate || undefined,
              completed: false,
              createdAt: now,
            },
          ]
        : [],
      history: [],
      photoSummary: input.photoSummary,
      photoAssets: input.photoAssets,
      createdAt: now,
      updatedAt: now,
    };
    this.logClaimHistory(claim, "claim.created", "Claim created from intake.", actorUserId);
    tenant.claims.unshift(claim);
    this.recordAudit(organizationId, actorUserId, claim.id, "claim.create", `Created claim ${claim.claimNumber}.`);
    return structuredClone(claim);
  }

  update(organizationId: string, actorUserId: string, claimId: string, input: Partial<IntakeClaimInput>): ClaimRecord {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    Object.assign(claim, input, { updatedAt: new Date().toISOString() });
    this.logClaimHistory(claim, "claim.updated", "Claim summary updated.", actorUserId);
    this.recordAudit(organizationId, actorUserId, claim.id, "claim.update", `Updated claim ${claim.claimNumber}.`);
    return structuredClone(claim);
  }

  close(organizationId: string, actorUserId: string, claimId: string, closureCode: string): ClaimRecord {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.status = "closed";
    claim.closureCode = closureCode as ClaimRecord["closureCode"];
    claim.updatedAt = new Date().toISOString();
    this.logClaimHistory(claim, "claim.closed", `Claim closed with code ${closureCode || "unspecified"}.`, actorUserId);
    this.recordAudit(organizationId, actorUserId, claim.id, "claim.close", `Closed claim ${claim.claimNumber}.`);
    return structuredClone(claim);
  }

  reopen(organizationId: string, actorUserId: string, claimId: string): ClaimRecord {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.status = "open";
    claim.deletedAt = undefined;
    claim.updatedAt = new Date().toISOString();
    this.logClaimHistory(claim, "claim.reopened", "Claim reopened.", actorUserId);
    this.recordAudit(organizationId, actorUserId, claim.id, "claim.reopen", `Reopened claim ${claim.claimNumber}.`);
    return structuredClone(claim);
  }

  markDeleted(organizationId: string, actorUserId: string, claimId: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.deletedAt = new Date().toISOString();
    this.logClaimHistory(claim, "claim.deleted", "Claim moved to deleted inventory.", actorUserId);
    this.recordAudit(organizationId, actorUserId, claim.id, "claim.delete", `Deleted claim ${claim.claimNumber}.`);
    return structuredClone(claim);
  }

  restoreDeleted(organizationId: string, actorUserId: string, claimId: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.deletedAt = undefined;
    if (claim.status === "closed") {
      claim.status = "open";
    }
    this.logClaimHistory(claim, "claim.restored", "Deleted claim restored.", actorUserId);
    return structuredClone(claim);
  }

  permanentlyDelete(organizationId: string, actorUserId: string, claimId: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const index = tenant.claims.findIndex((claim) => claim.id === claimId);
    if (index === -1) throw new NotFoundException(`Claim ${claimId} not found`);
    const [claim] = tenant.claims.splice(index, 1);
    this.recordAudit(organizationId, actorUserId, claimId, "claim.permanent-delete", `Permanently deleted claim ${claim.claimNumber}.`);
    return { removed: true, claimId };
  }

  emptyDeleted(organizationId: string, actorUserId: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const before = tenant.claims.length;
    tenant.claims = tenant.claims.filter((claim) => !claim.deletedAt);
    const removed = before - tenant.claims.length;
    this.recordAudit(organizationId, actorUserId, "deleted-bin", "claim.deleted-bin.empty", `Emptied deleted claim bin (${removed} removed).`);
    return { removed };
  }

  toggleStar(organizationId: string, actorUserId: string, claimId: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.starred = !claim.starred;
    this.logClaimHistory(claim, "claim.starred", `${claim.starred ? "Starred" : "Unstarred"} claim.`, actorUserId);
    return structuredClone(claim);
  }

  assignClaim(organizationId: string, actorUserId: string, claimId: string, assignedUserId: string, assignedDisplayName?: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    const assignedUser = this.platformState.getUser(assignedUserId);
    claim.assignedUserId = assignedUserId;
    claim.assignedDisplayName = assignedDisplayName || `${assignedUser.firstName} ${assignedUser.lastName}`;
    this.logClaimHistory(claim, "claim.assigned", `Claim assigned to ${claim.assignedDisplayName}.`, actorUserId);
    this.recordAudit(organizationId, actorUserId, claim.id, "claim.assign", `Assigned claim ${claim.claimNumber} to ${claim.assignedDisplayName}.`);
    return structuredClone(claim);
  }

  markInspectionCompleted(organizationId: string, actorUserId: string, claimId: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.inspectionDate = claim.inspectionDate ? "" : new Date().toISOString().slice(0, 10);
    this.logClaimHistory(claim, "claim.milestone", "Inspection completed milestone recorded.", actorUserId);
    return structuredClone(claim);
  }

  markPaymentMade(organizationId: string, actorUserId: string, claimId: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.paymentDate = claim.paymentDate ? "" : new Date().toISOString().slice(0, 10);
    this.logClaimHistory(claim, "claim.milestone", "Payment made milestone recorded.", actorUserId);
    return structuredClone(claim);
  }

  markContacted(organizationId: string, actorUserId: string, claimId: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.contactDate = claim.contactDate ? "" : new Date().toISOString().slice(0, 10);
    this.logClaimHistory(claim, "claim.milestone", "Initial contact milestone recorded.", actorUserId);
    return structuredClone(claim);
  }

  toggleChecklistItem(organizationId: string, actorUserId: string, claimId: string, stepKey: string, itemKey: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    const step = claim.steps.find((entry) => entry.key === stepKey);
    const item = step?.items.find((entry) => entry.key === itemKey);
    if (!step || !item) throw new NotFoundException(`Checklist item ${itemKey} not found`);
    item.checked = !item.checked;
    item.checkedAt = item.checked ? new Date().toISOString() : undefined;
    this.logClaimHistory(claim, "claim.checklist", `${item.checked ? "Completed" : "Reopened"} checklist item ${item.label}.`, actorUserId);
    return structuredClone(claim);
  }

  updateStepNotes(organizationId: string, actorUserId: string, claimId: string, stepKey: ClaimStepKey, notes: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    const step = claim.steps.find((entry) => entry.key === stepKey);
    if (!step) throw new NotFoundException(`Step ${stepKey} not found`);
    step.notes = notes;
    this.logClaimHistory(claim, "claim.step-note", `Updated notes for ${step.label}.`, actorUserId);
    return structuredClone(claim);
  }

  addPinnedNote(organizationId: string, actorUserId: string, claimId: string, body: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.pinnedNotes.unshift({
      id: `note-${Date.now()}`,
      body: body.trim(),
      createdAt: new Date().toISOString(),
    });
    this.logClaimHistory(claim, "claim.note", "Pinned note added.", actorUserId);
    return structuredClone(claim);
  }

  deletePinnedNote(organizationId: string, actorUserId: string, claimId: string, noteId: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.pinnedNotes = claim.pinnedNotes.filter((note) => note.id !== noteId);
    this.logClaimHistory(claim, "claim.note", "Pinned note deleted.", actorUserId);
    return structuredClone(claim);
  }

  addActionItem(organizationId: string, actorUserId: string, claimId: string, text: string, dueDate?: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.actionItems.unshift({
      id: `action-${Date.now()}`,
      text: text.trim(),
      dueDate: dueDate || undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    this.logClaimHistory(claim, "claim.action", "Action plan item added.", actorUserId);
    return structuredClone(claim);
  }

  deleteActionItem(organizationId: string, actorUserId: string, claimId: string, actionId: string) {
    const claim = this.findClaim(organizationId, claimId, actorUserId);
    claim.actionItems = claim.actionItems.filter((item) => item.id !== actionId);
    this.logClaimHistory(claim, "claim.action", "Action plan item deleted.", actorUserId);
    return structuredClone(claim);
  }

  toggleActionItem(organizationId: string, actorUserId: string, claimId: string, actionId: string) {
    const claim = this.findClaim(organizationId, claimId);
    const action = claim.actionItems.find((item) => item.id === actionId);
    if (!action) throw new NotFoundException(`Action ${actionId} not found`);
    action.completed = !action.completed;
    action.completedAt = action.completed ? new Date().toISOString() : undefined;
    this.logClaimHistory(claim, "claim.action", `${action.completed ? "Completed" : "Reopened"} action plan ${action.text}.`, actorUserId);
    return structuredClone(claim);
  }

  getGeneratedNote(organizationId: string, userId: string, claimId: string) {
    const tenant = this.platformState.getTenant(organizationId);
    const claim = this.findClaim(organizationId, claimId, userId);
    const cannedMap = Object.fromEntries(tenant.cannedPhrases.map((phrase) => [phrase.checklistItemKey, phrase.canned]));
    return buildGeneratedNote(claim, cannedMap, tenant.noteTemplate);
  }

  private findClaim(organizationId: string, claimId: string, userId?: string) {
    const claims = userId ? this.getScopedClaims(organizationId, userId) : this.platformState.getTenant(organizationId).claims;
    const claim = claims.find((entry) => entry.id === claimId);
    if (!claim) throw new NotFoundException(`Claim ${claimId} not found`);
    return claim;
  }

  private logClaimHistory(claim: ClaimRecord, eventType: string, message: string, actorUserId?: string) {
    const now = new Date().toISOString();
    claim.updatedAt = now;
    claim.history.unshift({
      id: `history-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      eventType,
      message,
      actorUserId,
      createdAt: now,
    });
  }

  private recordAudit(organizationId: string, actorUserId: string, entityId: string, action: string, summary: string) {
    this.auditLog.record({
      organizationId,
      actorUserId,
      entityType: "claim",
      entityId,
      action,
      summary,
    });
  }
}
