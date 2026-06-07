import { Body, Controller, Get, Headers, Put } from "@nestjs/common";
import type { UserDashboardLayout } from "../../../../shared/src";
import { resolveRequestContext } from "../../common/request-context";
import { DashboardService } from "./dashboard.service";

@Controller("dashboard")
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  getDashboard(@Headers() headers: Record<string, string | string[] | undefined>) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.dashboardService.getDashboard(context.organizationId, context.userId) };
  }

  @Put("layout")
  updateLayout(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: UserDashboardLayout,
  ) {
    const context = resolveRequestContext(headers);
    return { success: true, data: this.dashboardService.updateUserDashboardLayout(context.organizationId, context.userId, body) };
  }
}
