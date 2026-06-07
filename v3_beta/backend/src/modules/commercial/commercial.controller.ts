import { Body, Controller, Get, Headers, Param, Post, Query } from "@nestjs/common";
import type { AccessRequestInput } from "../../../../shared/src";
import { requireRequestRole, resolveRequestContext } from "../../common/request-context";
import { CommercialService } from "./commercial.service";

@Controller("commercial")
export class CommercialController {
  constructor(private readonly commercialService: CommercialService) {}

  @Get("access-portal")
  getAccessPortal(@Query("organizationId") organizationId?: string) {
    return { success: true, data: this.commercialService.getAccessPortal(organizationId || "org-1") };
  }

  @Get("license-summary")
  getLicenseSummary(@Query("organizationId") organizationId?: string) {
    return { success: true, data: this.commercialService.getLicenseSummary(organizationId || "org-1") };
  }

  @Post("access-request")
  createAccessRequest(@Body() body: AccessRequestInput & { organizationId?: string }) {
    return {
      success: true,
      data: this.commercialService.createAccessRequest(
        {
          companyName: body.companyName,
          contactName: body.contactName,
          contactEmail: body.contactEmail,
          requestedPlanId: body.requestedPlanId,
          desiredSeatCount: body.desiredSeatCount,
          notes: body.notes,
        },
        body.organizationId || "org-1",
      ),
    };
  }

  @Post("access-request/:requestId/activate")
  activateAccessRequest(
    @Param("requestId") requestId: string,
    @Body() body: { organizationId?: string },
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const context = resolveRequestContext(headers);
    requireRequestRole(context, ["manager", "admin"]);
    return { success: true, data: this.commercialService.activateAccessRequest(requestId, body.organizationId || "org-1") };
  }

  @Post("access-portal/sandbox-refresh")
  refreshSandboxCommercialData(
    @Body() body: { organizationId?: string },
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const context = resolveRequestContext(headers);
    requireRequestRole(context, ["manager", "admin"]);
    return { success: true, data: this.commercialService.generateSandboxCommercialData(body.organizationId || "org-1") };
  }
}
