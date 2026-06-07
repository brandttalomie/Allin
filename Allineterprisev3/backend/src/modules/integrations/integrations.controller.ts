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
}
