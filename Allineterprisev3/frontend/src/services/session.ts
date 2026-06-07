export type WorkspaceRole = "adjuster" | "manager";
export type WorkspaceIdentityProvider = "mock" | "okta" | "windows" | "saml";
export type WorkspaceAuthMode = "mock" | "sso-ready";

export interface WorkspaceSession {
  userId: string;
  role: WorkspaceRole;
  displayName: string;
  email: string;
  loginName: string;
  identityProvider: WorkspaceIdentityProvider;
  authMode: WorkspaceAuthMode;
}

const SESSION_KEY = "claims-os-session";
const SESSION_EVENT = "claims-os-session-change";

const defaultSession: WorkspaceSession = {
  userId: "user-adjuster-demo",
  role: "adjuster",
  displayName: "Alex Adjuster",
  email: "alex.adjuster@allin.demo",
  loginName: "alex.adjuster",
  identityProvider: "mock",
  authMode: "mock",
};

export function getWorkspaceSession(): WorkspaceSession {
  const stored = window.localStorage.getItem(SESSION_KEY);
  if (!stored) return defaultSession;

  try {
    return { ...defaultSession, ...JSON.parse(stored) } as WorkspaceSession;
  } catch {
    return defaultSession;
  }
}

export function setWorkspaceSession(session: WorkspaceSession) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail: session }));
}

export function getWorkspaceSessionEventName() {
  return SESSION_EVENT;
}
