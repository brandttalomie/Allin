import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./modules/auth/auth.module";
import { ClaimsModule } from "./modules/claims/claims.module";
import { DashboardModule } from "./modules/dashboard/dashboard.module";
import { IntegrationsModule } from "./modules/integrations/integrations.module";
import { ManagerModule } from "./modules/manager/manager.module";
import { PlatformModule } from "./platform/platform.module";

@Module({
  imports: [PlatformModule, HealthModule, AuthModule, ClaimsModule, DashboardModule, ManagerModule, IntegrationsModule],
})
export class AppModule {}
