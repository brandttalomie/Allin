import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query } from "@nestjs/common";
import type { ClaimStepKey, IntakeClaimInput } from "../../../../shared/src";
import { resolveRequestContext } from "../../common/request-context";
import { ClaimsService } from "./claims.service";

@Controller("claims")
export class ClaimsController {
  constructor(private readonly claimsService: ClaimsService) {}

  @Get()
  getClaims(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Query("mode") mode?: "active" | "stored" | "deleted" | "all",
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.getAll(context.organizationId, context.userId, mode ?? "active") };
  }

  @Post()
  createClaim(@Headers() headers: Record<string, string | string[] | undefined>, @Body() body: IntakeClaimInput) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.create(context.organizationId, context.userId, body) };
  }

  @Get(":claimId")
  getClaim(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.getById(context.organizationId, context.userId, claimId) };
  }

  @Patch(":claimId")
  updateClaim(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Body() body: Partial<IntakeClaimInput>,
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.update(context.organizationId, context.userId, claimId, body) };
  }

  @Post(":claimId/close")
  closeClaim(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Body() body: { closureCode: string },
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.close(context.organizationId, context.userId, claimId, body.closureCode) };
  }

  @Post(":claimId/reopen")
  reopenClaim(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.reopen(context.organizationId, context.userId, claimId) };
  }

  @Post(":claimId/delete")
  deleteClaim(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.markDeleted(context.organizationId, context.userId, claimId) };
  }

  @Post(":claimId/restore")
  restoreClaim(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.restoreDeleted(context.organizationId, context.userId, claimId) };
  }

  @Delete("deleted/bin")
  emptyDeletedBin(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.emptyDeleted(context.organizationId, context.userId) };
  }

  @Delete(":claimId")
  permanentlyDeleteClaim(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.permanentlyDelete(context.organizationId, context.userId, claimId) };
  }

  @Post(":claimId/star")
  toggleStar(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.toggleStar(context.organizationId, context.userId, claimId) };
  }

  @Post(":claimId/assign")
  assignClaim(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Body() body: { assignedUserId: string; assignedDisplayName?: string },
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.assignClaim(context.organizationId, context.userId, claimId, body.assignedUserId, body.assignedDisplayName) };
  }

  @Post(":claimId/milestones/contact")
  markContacted(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.markContacted(context.organizationId, context.userId, claimId) };
  }

  @Post(":claimId/milestones/inspection")
  markInspectionComplete(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.markInspectionCompleted(context.organizationId, context.userId, claimId) };
  }

  @Post(":claimId/milestones/payment")
  markPaymentMade(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.markPaymentMade(context.organizationId, context.userId, claimId) };
  }

  @Post(":claimId/checklist/toggle")
  toggleChecklistItem(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Body() body: { stepKey: string; itemKey: string },
  ) {
    const context = resolveRequestContext(headers);
    return {
      success: true,
      data: this.claimsService.toggleChecklistItem(context.organizationId, context.userId, claimId, body.stepKey, body.itemKey),
    };
  }

  @Patch(":claimId/steps/:stepKey/notes")
  updateStepNotes(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Param("stepKey") stepKey: ClaimStepKey,
    @Body() body: { notes: string },
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.updateStepNotes(context.organizationId, context.userId, claimId, stepKey, body.notes) };
  }

  @Post(":claimId/pinned-notes")
  addPinnedNote(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Body() body: { body: string },
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.addPinnedNote(context.organizationId, context.userId, claimId, body.body) };
  }

  @Delete(":claimId/pinned-notes/:noteId")
  deletePinnedNote(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Param("noteId") noteId: string,
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.deletePinnedNote(context.organizationId, context.userId, claimId, noteId) };
  }

  @Post(":claimId/action-items")
  addActionItem(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Body() body: { text: string; dueDate?: string },
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.addActionItem(context.organizationId, context.userId, claimId, body.text, body.dueDate) };
  }

  @Delete(":claimId/action-items/:actionId")
  deleteActionItem(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Param("actionId") actionId: string,
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.deleteActionItem(context.organizationId, context.userId, claimId, actionId) };
  }

  @Post(":claimId/action-items/:actionId/toggle")
  toggleActionItem(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("claimId") claimId: string,
    @Param("actionId") actionId: string,
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.toggleActionItem(context.organizationId, context.userId, claimId, actionId) };
  }

  @Get(":claimId/generated-note")
  getGeneratedNote(@Headers() headers: Record<string, string | string[] | undefined>, @Param("claimId") claimId: string) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.claimsService.getGeneratedNote(context.organizationId, context.userId, claimId) };
  }
}
