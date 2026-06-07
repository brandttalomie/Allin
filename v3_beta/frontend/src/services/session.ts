import type { RegisteredWorkspaceUser, TeamDirectoryMember, WorkspaceBootstrapPayload } from "../../../shared/src";

export type WorkspaceRole = "adjuster" | "manager";
export type WorkspaceIdentityProvider = "mock" | "okta" | "windows" | "saml";
export type WorkspaceAuthMode = "mock" | "sso-ready";

export interface WorkspaceSession {
  userId: string;
  organizationId: string;
  tenantName: string;
  isAuthenticated: boolean;
  role: WorkspaceRole;
  displayName: string;
  email: string;
  loginName: string;
  identityProvider: WorkspaceIdentityProvider;
  authMode: WorkspaceAuthMode;
  accessStatus: "active" | "payment_pending" | "provisioning";
}

export interface WorkspaceProfileOption extends WorkspaceSession {
  workspaceLabel: string;
  workspaceHint: string;
}

const SESSION_KEY = "claims-os-session";
const SESSION_EVENT = "claims-os-session-change";
const REGISTERED_USERS_KEY = "claims-os-registered-users";
const TENANT_ACCESS_STATUS_KEY = "claims-os-tenant-access-status";
const WORKSPACE_PROFILES_KEY = "claims-os-workspace-profiles";
const WORKSPACE_BOOTSTRAP_KEY = "claims-os-workspace-bootstrap";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";

const defaultSession: WorkspaceSession = {
  userId: "user-adjuster-demo",
  organizationId: "org-1",
  tenantName: "AllIn Demo Carrier",
  isAuthenticated: false,
  role: "adjuster",
  displayName: "Alan Adjuster (A)",
  email: "alan.adjuster@allin.demo",
  loginName: "alan.adjuster",
  identityProvider: "mock",
  authMode: "mock",
  accessStatus: "active",
};

export const WORKSPACE_PROFILE_OPTIONS: WorkspaceProfileOption[] = [
  {
    userId: "user-adjuster-demo",
    organizationId: "org-1",
    tenantName: "AllIn Demo Carrier",
    isAuthenticated: true,
    role: "adjuster",
    displayName: "Alan Adjuster (A)",
    email: "alan.adjuster@allin.demo",
    loginName: "alan.adjuster",
    identityProvider: "mock",
    authMode: "sso-ready",
    accessStatus: "active",
    workspaceLabel: "Adjuster | Alan Adjuster (A)",
    workspaceHint: "High-volume property desk",
  },
  {
    userId: "user-adjuster-taylor",
    organizationId: "org-1",
    tenantName: "AllIn Demo Carrier",
    isAuthenticated: true,
    role: "adjuster",
    displayName: "Taylor Bennett (A)",
    email: "taylor.bennett@allin.demo",
    loginName: "taylor.bennett",
    identityProvider: "mock",
    authMode: "sso-ready",
    accessStatus: "active",
    workspaceLabel: "Adjuster | Taylor Bennett (A)",
    workspaceHint: "Balanced daily claim mix",
  },
  {
    userId: "user-adjuster-emma",
    organizationId: "org-1",
    tenantName: "AllIn Demo Carrier",
    isAuthenticated: true,
    role: "adjuster",
    displayName: "Emma Lawson (A)",
    email: "emma.lawson@allin.demo",
    loginName: "emma.lawson",
    identityProvider: "mock",
    authMode: "sso-ready",
    accessStatus: "active",
    workspaceLabel: "Adjuster | Emma Lawson (A)",
    workspaceHint: "Quality-first lighter desk",
  },
  {
    userId: "user-manager-demo",
    organizationId: "org-1",
    tenantName: "AllIn Demo Carrier",
    isAuthenticated: true,
    role: "manager",
    displayName: "Morgan Manager",
    email: "morgan.manager@allin.demo",
    loginName: "morgan.manager",
    identityProvider: "mock",
    authMode: "sso-ready",
    accessStatus: "active",
    workspaceLabel: "Manager | Morgan Manager",
    workspaceHint: "Team dashboard and rules owner",
  },
];

function isBrowser() {
  return typeof window !== "undefined";
}

function isLocalWorkspaceHost() {
  if (!isBrowser()) return false;
  return ["127.0.0.1", "localhost"].includes(window.location.hostname);
}

function toWorkspaceProfile(member: TeamDirectoryMember): WorkspaceProfileOption {
  return {
    userId: member.id,
    organizationId: member.organizationId,
    tenantName: "AllIn Demo Carrier",
    isAuthenticated: true,
    role: member.userType === "manager" ? "manager" : "adjuster",
    displayName: member.displayName,
    email: member.email,
    loginName: member.loginName,
    identityProvider: member.identityProvider,
    authMode: member.authMode === "hybrid" ? "sso-ready" : member.authMode,
    accessStatus: "active",
    workspaceLabel: `${member.userType === "manager" ? "Manager" : "Adjuster"} | ${member.displayName}`,
    workspaceHint: member.teamName || "Workspace member",
  };
}

async function requestSession<T>(path: string, init?: RequestInit) {
  const response = await fetch(`${API_BASE_URL}/api/auth${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    throw new Error(`Auth request failed (${response.status})`);
  }

  const payload = await response.json() as { success: boolean; data: T };
  return payload.data;
}

function toWorkspaceSession(session: {
  user: {
    id: string;
    organizationId: string;
    displayName: string;
    email: string;
    loginName: string;
    identityProvider: WorkspaceIdentityProvider;
    authMode: WorkspaceAuthMode;
    userType: "adjuster" | "manager" | "admin" | "read_only";
  } | null;
  tenantAccessStatus: WorkspaceSession["accessStatus"] | "suspended";
}): WorkspaceSession {
  if (!session.user) {
    return defaultSession;
  }

  return {
    userId: session.user.id,
    organizationId: session.user.organizationId,
    tenantName: "AllIn Demo Carrier",
    isAuthenticated: true,
    role: session.user.userType === "manager" ? "manager" : "adjuster",
    displayName: session.user.displayName,
    email: session.user.email,
    loginName: session.user.loginName,
    identityProvider: session.user.identityProvider,
    authMode: session.user.authMode,
    accessStatus: session.tenantAccessStatus === "suspended" ? "payment_pending" : session.tenantAccessStatus,
  };
}

function buildDefaultRegisteredUsers(): RegisteredWorkspaceUser[] {
  const timestamp = new Date().toISOString();
  return WORKSPACE_PROFILE_OPTIONS.map((profile) => ({
    id: profile.userId,
    organizationId: profile.organizationId,
    displayName: profile.displayName,
    loginName: profile.loginName,
    email: profile.email,
    role: profile.role,
    accessGranted: true,
    invitedBy: "system",
    registeredAt: timestamp,
    lastGrantedAt: timestamp,
  }));
}

function readRegisteredUsersStore(): RegisteredWorkspaceUser[] {
  if (!isBrowser()) return buildDefaultRegisteredUsers();
  const stored = window.localStorage.getItem(REGISTERED_USERS_KEY);
  if (!stored) {
    const seeded = buildDefaultRegisteredUsers();
    window.localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(seeded));
    return seeded;
  }

  try {
    const parsed = JSON.parse(stored) as RegisteredWorkspaceUser[];
    return parsed.length ? parsed : buildDefaultRegisteredUsers();
  } catch {
    return buildDefaultRegisteredUsers();
  }
}

function writeRegisteredUsersStore(users: RegisteredWorkspaceUser[]) {
  if (!isBrowser()) return;
  window.localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
}

function readWorkspaceProfilesStore(): WorkspaceProfileOption[] {
  if (!isBrowser()) return WORKSPACE_PROFILE_OPTIONS;
  const stored = window.localStorage.getItem(WORKSPACE_PROFILES_KEY);
  if (!stored) return WORKSPACE_PROFILE_OPTIONS;

  try {
    const parsed = JSON.parse(stored) as WorkspaceProfileOption[];
    return parsed.length ? parsed : WORKSPACE_PROFILE_OPTIONS;
  } catch {
    return WORKSPACE_PROFILE_OPTIONS;
  }
}

function writeWorkspaceProfilesStore(profiles: WorkspaceProfileOption[]) {
  if (!isBrowser()) return;
  window.localStorage.setItem(WORKSPACE_PROFILES_KEY, JSON.stringify(profiles));
}

function writeWorkspaceBootstrapStore(payload: WorkspaceBootstrapPayload) {
  if (!isBrowser()) return;
  window.localStorage.setItem(WORKSPACE_BOOTSTRAP_KEY, JSON.stringify(payload));
}

function readTenantAccessStatus(): WorkspaceSession["accessStatus"] {
  if (!isBrowser()) return "active";
  const stored = window.localStorage.getItem(TENANT_ACCESS_STATUS_KEY);
  if (stored === "payment_pending" || stored === "provisioning" || stored === "active") {
    return stored;
  }
  return "active";
}

export function getWorkspaceSession(): WorkspaceSession {
  const stored = window.localStorage.getItem(SESSION_KEY);
  if (!stored) return defaultSession;

  try {
    return { ...defaultSession, ...JSON.parse(stored) } as WorkspaceSession;
  } catch {
    return defaultSession;
  }
}

export function getWorkspaceProfiles() {
  return readWorkspaceProfilesStore().map((profile) => ({ ...profile }));
}

export function getWorkspaceProfileByUserId(userId: string) {
  return WORKSPACE_PROFILE_OPTIONS.find((profile) => profile.userId === userId) ?? null;
}

export function getWorkspaceProfileByLoginName(loginName: string) {
  const normalized = loginName.trim().toLowerCase();
  if (!normalized) return null;
  return WORKSPACE_PROFILE_OPTIONS.find((profile) => profile.loginName.toLowerCase() === normalized) ?? null;
}

export function getRegisteredWorkspaceUsers() {
  return readRegisteredUsersStore().map((user) => ({ ...user }));
}

export function getRegisteredWorkspaceUserByLoginName(loginName: string) {
  const normalized = loginName.trim().toLowerCase();
  if (!normalized) return null;
  return readRegisteredUsersStore().find((user) => user.loginName.toLowerCase() === normalized) ?? null;
}

export function registerWorkspaceUser(input: {
  displayName: string;
  loginName: string;
  email: string;
  role: RegisteredWorkspaceUser["role"];
  organizationId?: string;
  invitedBy?: string;
}) {
  const normalizedLogin = input.loginName.trim().toLowerCase();
  if (!normalizedLogin) return null;

  const existing = getRegisteredWorkspaceUserByLoginName(normalizedLogin);
  const timestamp = new Date().toISOString();
  const nextRecord: RegisteredWorkspaceUser = existing
    ? {
        ...existing,
        displayName: input.displayName.trim() || existing.displayName,
        email: input.email.trim() || existing.email,
        role: input.role,
      }
    : {
        id: `registered-${Date.now()}`,
        organizationId: input.organizationId ?? "org-1",
        displayName: input.displayName.trim(),
        loginName: normalizedLogin,
        email: input.email.trim(),
        role: input.role,
        accessGranted: false,
        invitedBy: input.invitedBy ?? "manager",
        registeredAt: timestamp,
      };

  const users = readRegisteredUsersStore().filter((user) => user.loginName.toLowerCase() !== normalizedLogin);
  users.unshift(nextRecord);
  writeRegisteredUsersStore(users);
  return { ...nextRecord };
}

export function setRegisteredWorkspaceUserAccess(loginName: string, accessGranted: boolean) {
  const normalizedLogin = loginName.trim().toLowerCase();
  if (!normalizedLogin) return null;
  const users = readRegisteredUsersStore();
  const match = users.find((user) => user.loginName.toLowerCase() === normalizedLogin);
  if (!match) return null;
  match.accessGranted = accessGranted;
  match.lastGrantedAt = accessGranted ? new Date().toISOString() : undefined;
  writeRegisteredUsersStore(users);
  return { ...match };
}

export function getWorkspaceTenantAccessStatus() {
  return readTenantAccessStatus();
}

export function setWorkspaceTenantAccessStatus(status: WorkspaceSession["accessStatus"]) {
  if (!isBrowser()) return;
  window.localStorage.setItem(TENANT_ACCESS_STATUS_KEY, status);
}

export function canWorkspaceLogin(loginName: string) {
  const profile = getWorkspaceProfileByLoginName(loginName);
  const registeredUser = getRegisteredWorkspaceUserByLoginName(loginName);
  const tenantAccessStatus = readTenantAccessStatus();

  return {
    profile,
    registeredUser,
    tenantAccessStatus,
    canAccess:
      Boolean(profile)
      && tenantAccessStatus === "active"
      && Boolean(registeredUser?.accessGranted),
  };
}

export function setWorkspaceSession(session: WorkspaceSession) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail: session }));
}

export async function refreshWorkspaceSession() {
  if (!isBrowser()) return defaultSession;
  try {
    const session = await requestSession<{ user: Parameters<typeof toWorkspaceSession>[0]["user"]; tenantAccessStatus: Parameters<typeof toWorkspaceSession>[0]["tenantAccessStatus"] }>("/session");
    const next = toWorkspaceSession(session);
    if (next.isAuthenticated) {
      const [profiles, bootstrap] = await Promise.all([
        requestSession<TeamDirectoryMember[]>("/profiles").catch(() => []),
        requestSession<WorkspaceBootstrapPayload>("/bootstrap").catch(() => null),
      ]);
      if (profiles.length) {
        writeWorkspaceProfilesStore(profiles.map((member) => toWorkspaceProfile(member)));
      }
      if (bootstrap) {
        writeWorkspaceBootstrapStore(bootstrap);
      }
    }
    setWorkspaceSession(next);
    return next;
  } catch {
    setWorkspaceSession(defaultSession);
    return defaultSession;
  }
}

export async function signInWorkspaceProfile(userId: string) {
  const profile = getWorkspaceProfileByUserId(userId);
  if (!profile) return null;
  return signInWorkspaceByLoginName(profile.loginName);
}

export async function signInWorkspaceByLoginName(loginName: string) {
  const access = canWorkspaceLogin(loginName);
  if (!access.profile || !access.registeredUser || !access.canAccess) return null;
  try {
    await requestSession("/login", {
      method: "POST",
      body: JSON.stringify({ loginName: access.profile.loginName }),
    });
    return refreshWorkspaceSession();
  } catch {
    if (!isLocalWorkspaceHost()) {
      return null;
    }

    setWorkspaceSession({
      ...access.profile,
      isAuthenticated: true,
      accessStatus: access.tenantAccessStatus,
    });
    return access.profile;
  }
}

export function resolveWorkspaceLoginState(loginName: string) {
  const { profile, registeredUser, tenantAccessStatus, canAccess } = canWorkspaceLogin(loginName);
  if (!profile) {
    return {
      state: "unknown_login" as const,
      profile: null,
      registeredUser: null,
      tenantAccessStatus,
      message: "That login name is not recognized for this workspace.",
    };
  }
  if (tenantAccessStatus !== "active") {
    return {
      state: "workspace_unpaid" as const,
      profile,
      registeredUser,
      tenantAccessStatus,
      message: "Workspace access is not active yet. Payment and provisioning still need to be completed.",
    };
  }
  if (!registeredUser) {
    return {
      state: "not_registered" as const,
      profile,
      registeredUser: null,
      tenantAccessStatus,
      message: "This login has not been registered for workspace access yet.",
    };
  }
  if (!registeredUser.accessGranted || !canAccess) {
    return {
      state: "access_not_granted" as const,
      profile,
      registeredUser,
      tenantAccessStatus,
      message: "Access has not been granted for this login yet.",
    };
  }
  return {
    state: "ready" as const,
    profile,
    registeredUser,
    tenantAccessStatus,
    message: "",
  };
}

export async function signInRegisteredWorkspaceUser(loginName: string) {
  const resolution = resolveWorkspaceLoginState(loginName);
  if (resolution.state !== "ready" || !resolution.profile) return null;
  return signInWorkspaceByLoginName(resolution.profile.loginName);
}

export async function grantWorkspaceAccessByLoginName(loginName: string) {
  const profile = getWorkspaceProfileByLoginName(loginName);
  if (!profile) return null;
  const existing = getRegisteredWorkspaceUserByLoginName(loginName);
  if (!existing) {
    registerWorkspaceUser({
      displayName: profile.displayName,
      loginName: profile.loginName,
      email: profile.email,
      role: profile.role,
      organizationId: profile.organizationId,
      invitedBy: "system-test",
    });
  }
  setRegisteredWorkspaceUserAccess(loginName, true);
  setWorkspaceTenantAccessStatus("active");
  return signInWorkspaceByLoginName(profile.loginName);
}

export async function grantWorkspaceAccessTest(userId: string) {
  const profile = getWorkspaceProfileByUserId(userId);
  if (!profile) return null;
  return grantWorkspaceAccessByLoginName(profile.loginName);
}

export async function signOutWorkspace() {
  try {
    await requestSession("/logout", { method: "POST" });
  } finally {
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(WORKSPACE_BOOTSTRAP_KEY);
    window.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail: defaultSession }));
  }
}

export function getWorkspaceSessionEventName() {
  return SESSION_EVENT;
}
