import { Controller, Get } from "@nestjs/common";
import { IntegrationsService } from "./integrations.service";

@Controller("integrations")
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Get("catalog")
  getCatalog() {
    return { success: true, data: this.integrationsService.getAdapterCatalog() };
  }

  @Get("future-tabs")
  getFutureTabs() {
    return { success: true, data: this.integrationsService.getFutureTabs() };
  }

  @Get("adjuster-toolkit")
  getAdjusterToolkit() {
    return { success: true, data: this.integrationsService.getAdjusterToolkit() };
  }

  @Get("claim-note-bridges")
  getClaimNoteBridges() {
    return { success: true, data: this.integrationsService.getClaimNoteBridges() };
  }

  @Get("saas-blueprint")
  getSaasBlueprint() {
    return { success: true, data: this.integrationsService.getSaasBlueprint() };
  }
}
