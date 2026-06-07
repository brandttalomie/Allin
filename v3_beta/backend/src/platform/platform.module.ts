import { Global, Module } from "@nestjs/common";
import { AuditLogService } from "./audit-log.service";
import { PlatformSecurityConfigService } from "./platform-security-config.service";
import { PlatformStateService } from "./platform-state.service";

@Global()
@Module({
  providers: [PlatformStateService, AuditLogService, PlatformSecurityConfigService],
  exports: [PlatformStateService, AuditLogService, PlatformSecurityConfigService],
})
export class PlatformModule {}
