export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  message: string;
  details?: unknown;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface SessionUser {
  id: string;
  organizationId: string;
  email: string;
  loginName: string;
  firstName: string;
  lastName: string;
  displayName: string;
  roles: string[];
  permissions: string[];
  identityProvider: "mock" | "okta" | "windows" | "saml";
  authMode: "mock" | "sso-ready";
}

export interface SessionResponse {
  user: SessionUser | null;
}
