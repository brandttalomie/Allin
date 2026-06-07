import { Body, Controller, Get, Post } from "@nestjs/common";
import { AuthService } from "./auth.service";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  login(@Body() body: { email: string; password: string }) {
    return { success: true, data: this.authService.login(body.email) };
  }

  @Post("logout")
  logout() {
    return { success: true, data: { loggedOut: true } };
  }

  @Get("session")
  session() {
    return { success: true, data: this.authService.getMockSession() };
  }
}
