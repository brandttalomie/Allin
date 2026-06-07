import { Global, Module } from "@nestjs/common";
import { AuditLogService } from "./audit-log.service";
import { PlatformStateService } from "./platform-state.service";

@Global()
@Module({
  providers: [PlatformStateService, AuditLogService],
  exports: [PlatformStateService, AuditLogService],
})
export class PlatformModule {}
