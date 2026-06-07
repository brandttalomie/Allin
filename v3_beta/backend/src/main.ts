import { NestFactory } from "@nestjs/core";
import { json, urlencoded } from "express";
import { AppModule } from "./app.module";
import { createRateLimitMiddleware, createRequestIdentityMiddleware, createSecurityHeadersMiddleware } from "./common/http-hardening";
import { createSessionMiddleware } from "./middleware/session.middleware";
import { PlatformSecurityConfigService } from "./platform/platform-security-config.service";
import { PlatformStateService } from "./platform/platform-state.service";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const securityConfig = app.get(PlatformSecurityConfigService);
  const platformState = app.get(PlatformStateService);
  const expressApp = app.getHttpAdapter().getInstance();

  expressApp.disable("x-powered-by");
  if (securityConfig.trustProxy) {
    expressApp.set("trust proxy", 1);
  }

  app.use(json({ limit: securityConfig.maxBodySize }));
  app.use(urlencoded({ extended: true, limit: securityConfig.maxBodySize }));
  app.use(createSecurityHeadersMiddleware());
  app.use(createRateLimitMiddleware(securityConfig));
  app.use(createSessionMiddleware());
  app.use(createRequestIdentityMiddleware(securityConfig, platformState));
  app.setGlobalPrefix("api");
  app.enableCors({
    origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
      if (!origin || securityConfig.allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin not allowed by CORS policy."), false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-Request-Id", "X-User-Id", "X-Org-Id", "X-User-Roles"],
  });
  await app.listen(securityConfig.port);
}

void bootstrap();
