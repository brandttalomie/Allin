import { Body, Controller, Get, Headers, Post, Req, Res, UnauthorizedException } from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { parseCookies, serializeSessionCookie, sessionConfig, sessionStore } from "./session.store";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  async login(
    @Body() body: { identifier?: string; email?: string; loginName?: string; password?: string },
    @Res({ passthrough: true }) response: Response,
  ) {
    const data = this.authService.login(body.identifier || body.email || body.loginName || "");
    if (sessionStore.isEnabled() && data.user) {
      const session = await sessionStore.create({
        userId: data.user.id,
        organizationId: data.user.organizationId,
        roles: data.user.roles,
      });
      response.setHeader("Set-Cookie", serializeSessionCookie(session.sessionId));
    }
    return { success: true, data };
  }

  @Post("logout")
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const sessionId = parseCookies(request.header("cookie"))[sessionConfig.cookieName];
    if (sessionStore.isEnabled() && sessionId) await sessionStore.destroy(sessionId);
    response.setHeader("Set-Cookie", serializeSessionCookie("", 0));
    return { success: true, data: { loggedOut: true } };
  }

  @Get("session")
  session(@Headers() headers: Record<string, string | string[] | undefined>) {
    const userId = Array.isArray(headers["x-user-id"]) ? headers["x-user-id"][0] : headers["x-user-id"];
    return { success: true, data: sessionStore.isEnabled() ? this.authService.getSession(userId) : this.authService.getMockSession() };
  }

  @Get("profiles")
  profiles(@Headers() headers: Record<string, string | string[] | undefined>) {
    const headerUserId = Array.isArray(headers["x-user-id"]) ? headers["x-user-id"][0] : headers["x-user-id"];
    if (!headerUserId) {
      throw new UnauthorizedException("Missing authenticated user.");
    }
    return { success: true, data: this.authService.getWorkspaceProfiles(headerUserId) };
  }

  @Get("bootstrap")
  bootstrap(@Headers() headers: Record<string, string | string[] | undefined>) {
    const headerUserId = Array.isArray(headers["x-user-id"]) ? headers["x-user-id"][0] : headers["x-user-id"];
    if (!headerUserId) {
      throw new UnauthorizedException("Missing authenticated user.");
    }
    return { success: true, data: this.authService.getWorkspaceBootstrap(headerUserId) };
  }
}
