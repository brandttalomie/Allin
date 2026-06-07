import { Body, Controller, Delete, Get, Headers, Param, Post, Put } from "@nestjs/common";
import type { DashboardAnalyticsConfig, DashboardSentimentPoint, ManagerMetricDefinition, ManagerThresholds, PlatformSettings, UploadReviewRecord } from "../../../../shared/src";
import { requireRequestRole, resolveRequestContext } from "../../common/request-context";
import { ManagerService } from "./manager.service";

@Controller("manager")
export class ManagerController {
  constructor(private readonly managerService: ManagerService) {}

  private resolveManagerContext(headers: Record<string, string | string[] | undefined>) {
    const context = resolveRequestContext(headers);
    requireRequestRole(context, ["manager", "admin"]);
    return context;
  }

  @Get("thresholds")
  getThresholds(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getThresholds(context.organizationId) };
  }

  @Get("team-directory")
  getTeamDirectory(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getTeamDirectory(context.organizationId, context.userId) };
  }

  @Get("overview")
  getManagerOverview(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getManagerOverview(context.organizationId, context.userId) };
  }

  @Get("platform-settings")
  getPlatformSettings(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getPlatformSettings(context.organizationId) };
  }

  @Put("platform-settings")
  updatePlatformSettings(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: PlatformSettings,
  ) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.updatePlatformSettings(context.organizationId, context.userId, body) };
  }

  @Put("thresholds")
  updateThresholds(@Headers() headers: Record<string, string | string[] | undefined>, @Body() body: ManagerThresholds) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.updateThresholds(context.organizationId, context.userId, body) };
  }

  @Get("hints")
  getHints(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getHints(context.organizationId) };
  }

  @Put("hints/:hintId")
  updateHint(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Param("hintId") hintId: string,
    @Body() body: { body: string },
  ) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.updateHint(context.organizationId, context.userId, hintId, body.body) };
  }

  @Get("dashboard-config")
  getDashboardConfig(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getDashboardConfig(context.organizationId) };
  }

  @Get("dashboard-sentiment")
  getDashboardSentiment(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getDashboardSentimentSeries(context.organizationId) };
  }

  @Put("dashboard-sentiment")
  updateDashboardSentiment(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: DashboardSentimentPoint[],
  ) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.updateDashboardSentimentSeries(context.organizationId, context.userId, body) };
  }

  @Put("dashboard-config")
  updateDashboardConfig(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: DashboardAnalyticsConfig,
  ) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.updateDashboardConfig(context.organizationId, context.userId, body) };
  }

  @Get("metrics")
  getMetricDefinitions(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getMetricDefinitions(context.organizationId) };
  }

  @Put("metrics")
  replaceMetricDefinitions(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: ManagerMetricDefinition[],
  ) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.replaceMetricDefinitions(context.organizationId, context.userId, body) };
  }

  @Post("metrics")
  createMetricDefinition(@Headers() headers: Record<string, string | string[] | undefined>, @Body() body: ManagerMetricDefinition) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.createMetricDefinition(context.organizationId, context.userId, body) };
  }

  @Delete("metrics/:metricId")
  deleteMetricDefinition(@Headers() headers: Record<string, string | string[] | undefined>, @Param("metricId") metricId: string) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.deleteMetricDefinition(context.organizationId, context.userId, metricId) };
  }

  @Get("uploads")
  getUploads(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getUploadRecords(context.organizationId) };
  }

  @Put("uploads")
  replaceUploads(@Headers() headers: Record<string, string | string[] | undefined>, @Body() body: UploadReviewRecord[]) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.replaceUploadRecords(context.organizationId, context.userId, body) };
  }

  @Get("analytics")
  getAnalyticsSummary(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getAnalyticsSummary(context.organizationId) };
  }

  @Get("exceptions")
  getExceptions(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getExceptions(context.organizationId) };
  }

  @Get("claim-flags")
  getClaimFlags(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getClaimFlags(context.organizationId) };
  }

  @Get("comments")
  getComments(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getComments(context.organizationId) };
  }

  @Post("comments")
  addComment(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: { target: string; body: string },
  ) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.addComment(context.organizationId, context.userId, body.target, body.body) };
  }

  @Get("tasks")
  getTasks(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getTasks(context.organizationId) };
  }

  @Post("tasks")
  addTask(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: { title: string; owner: string; dueDate: string },
  ) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.addTask(context.organizationId, context.userId, body) };
  }

  @Post("tasks/:taskId/toggle")
  toggleTask(@Headers() headers: Record<string, string | string[] | undefined>, @Param("taskId") taskId: string) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.toggleTask(context.organizationId, context.userId, taskId) };
  }

  @Get("audit")
  getAuditLog(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = this.resolveManagerContext(headers);
    return { success: true, data: this.managerService.getAuditLog(context.organizationId) };
  }
}
