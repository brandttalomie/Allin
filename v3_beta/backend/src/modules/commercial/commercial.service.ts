import { Injectable } from "@nestjs/common";
import type { AccessRequestInput } from "../../../../shared/src";
import { PlatformStateService } from "../../platform/platform-state.service";

@Injectable()
export class CommercialService {
  constructor(private readonly platformState: PlatformStateService) {}

  getAccessPortal(organizationId = "org-1") {
    return this.platformState.getAccessPortalPayload(organizationId);
  }

  getLicenseSummary(organizationId = "org-1") {
    return this.platformState.getLicenseSummary(organizationId);
  }

  createAccessRequest(input: AccessRequestInput, organizationId = "org-1") {
    return this.platformState.createAccessRequest(organizationId, input);
  }

  activateAccessRequest(requestId: string, organizationId = "org-1") {
    return this.platformState.activateAccessRequest(organizationId, requestId);
  }

  generateSandboxCommercialData(organizationId = "org-1") {
    return this.platformState.generateSandboxCommercialData(organizationId);
  }
}
