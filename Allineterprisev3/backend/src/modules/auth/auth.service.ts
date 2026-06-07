import { Injectable } from "@nestjs/common";
import type { SessionResponse } from "../../../../shared/src";
import { PlatformStateService } from "../../platform/platform-state.service";

@Injectable()
export class AuthService {
  constructor(private readonly platformState: PlatformStateService) {}

  login(identifier: string): SessionResponse {
    const normalizedIdentifier = identifier.toLowerCase();
    const user =
      ["user-1", "user-2", "user-3"]
        .map((id) => this.platformState.getSessionUser(id))
        .find((entry) => entry.email.toLowerCase() === normalizedIdentifier || entry.loginName.toLowerCase() === normalizedIdentifier)
        ?? this.platformState.getSessionUser("user-1");
    return {
      user,
    };
  }

  getMockSession(): SessionResponse {
    return { user: this.platformState.getSessionUser("user-1") };
  }
}
