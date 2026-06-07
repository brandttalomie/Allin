import type { NextFunction, Request, Response } from "express";
import { parseCookies, serializeSessionCookie, sessionConfig, sessionStore, type SessionStore } from "../modules/auth/session.store";

export function createSessionMiddleware(store: SessionStore = sessionStore) {
  return async (request: Request, response: Response, next: NextFunction) => {
    if (!store.isEnabled()) return next();
    const sessionId = parseCookies(request.header("cookie"))[sessionConfig.cookieName];
    if (!sessionId) return next();
    const record = await store.read(sessionId);
    if (!record) {
      response.setHeader("Set-Cookie", serializeSessionCookie("", 0));
      return next();
    }
    const touched = await store.touch(sessionId, record);
    if (!touched) {
      response.setHeader("Set-Cookie", serializeSessionCookie("", 0));
      return next();
    }
    request.headers["x-user-id"] = touched.record.userId;
    request.headers["x-org-id"] = touched.record.organizationId;
    request.headers["x-user-roles"] = touched.record.roles.join(",");
    request.sessionAuthenticated = true;
    response.setHeader("Set-Cookie", serializeSessionCookie(touched.sessionId));
    next();
  };
}
