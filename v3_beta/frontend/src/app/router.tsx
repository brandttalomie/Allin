import { Component, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import logoLight from "../assets/logos/516B0028-6C02-415F-897F-EC41511F6338.png";
import logoDark from "../assets/logos/3047EA9D-1274-4483-B631-61EA0222B58F.png";
import { getNavigationForRole } from "./navigation";
import { disableSandboxMode, enableSandboxMode, getSandboxStatus, randomizeSandboxMode, SANDBOX_DATA_RESET_EVENT, setSandboxPerformanceProfile } from "../services/api";
import { getWorkspaceProfiles, getWorkspaceSession, getWorkspaceSessionEventName, refreshWorkspaceSession, signInWorkspaceProfile, signOutWorkspace, type WorkspaceProfileOption, type WorkspaceRole } from "../services/session";
import { DashboardPage } from "../modules/dashboard/DashboardPage";
import { AccessPortalPage } from "../modules/access/AccessPortalPage";
import { EntryPortalPage } from "../modules/access/EntryPortalPage";
import { IntakePage } from "../modules/intake/IntakePage";
import { ClaimsPage } from "../modules/claims/ClaimsPage";
import { ClaimsBrowserPage } from "../modules/claims/ClaimsBrowserPage";
import { PhotoReportsPage } from "../modules/photos/PhotoReportsPage";
import { ManagerPage } from "../modules/manager/ManagerPage";

const DEV_MODE_STORAGE_KEY = "claims-os-dev-mode";
const DEV_PREVIEW_STORAGE_KEY = "claims-os-dev-preview";
const DEV_PREVIEW_DEVICE_STORAGE_KEY = "claims-os-dev-preview-device";

type DevPreviewDevice = "desktop" | "phone" | "tablet";

class RouteErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null; componentStack: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null, componentStack: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    this.setState({ error, componentStack: info.componentStack });
  }

  render() {
    if (this.state.error) {
      return (
        <section className="page page-grid">
          <div className="panel">
            <strong>App route failed</strong>
            <div className="muted" style={{ marginTop: 8 }}>
              {this.state.error.message}
            </div>
            {this.state.componentStack ? (
              <pre style={{ marginTop: 12, whiteSpace: "pre-wrap", fontSize: 12, opacity: 0.8 }}>
                {this.state.componentStack}
              </pre>
            ) : null}
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}

function getAutomaticDeviceType(): DevPreviewDevice {
  if (typeof window === "undefined") return "desktop";
  if (window.innerWidth <= 720) return "phone";
  if (window.innerWidth <= 1100) return "tablet";
  return "desktop";
}

function readBooleanPreference(key: string) {
  return typeof window !== "undefined" && window.localStorage.getItem(key) === "true";
}

function writeBooleanPreference(key: string, value: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, value ? "true" : "false");
}

function readDevPreviewDevice(): DevPreviewDevice {
  if (typeof window === "undefined") return "phone";
  const stored = window.localStorage.getItem(DEV_PREVIEW_DEVICE_STORAGE_KEY);
  return stored === "desktop" || stored === "tablet" || stored === "phone" ? stored : "phone";
}

function writeDevPreviewDevice(value: DevPreviewDevice) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEV_PREVIEW_DEVICE_STORAGE_KEY, value);
}

function getNavIcon(id: string) {
  switch (id) {
    case "dashboard":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="4" width="7" height="7" rx="2" />
          <rect x="13" y="4" width="7" height="5" rx="2" />
          <rect x="4" y="13" width="7" height="7" rx="2" />
          <rect x="13" y="11" width="7" height="9" rx="2" />
        </svg>
      );
    case "intake":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 4.5h8l4 4v11a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 7 19.5v-13A2 2 0 0 1 8 4.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M16 4.5v4h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M10 12h6M10 16h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "claims":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="5" width="16" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 10h8M8 14h5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "claims-browser":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="m15 15 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8.5 10.5h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "photos":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="5" width="16" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="9" cy="10" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="m7 16 3.4-3.4a1.2 1.2 0 0 1 1.7 0L14 14.5l1.5-1.5a1.2 1.2 0 0 1 1.7 0L19 14.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "manager":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M5.5 8a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm13 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8.5 18c0-2 1.8-3.5 3.5-3.5s3.5 1.5 3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M2.5 18c0-1.5 1.2-2.7 2.7-2.7.7 0 1.3.2 1.8.6M21.5 18c0-1.5-1.2-2.7-2.7-2.7-.7 0-1.3.2-1.8.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
  }
}

function getSandboxIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 20V8.5h2V6h3v2.5h4V6h3v2.5h2V20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M5 11h14M9 14v6M15 14v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10 20v-3a2 2 0 0 1 4 0v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function getThemeIcon(nightMode: boolean) {
  return nightMode ? (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M16.5 14.5A6.5 6.5 0 0 1 9.5 7a6.7 6.7 0 0 1 .4-2.3A8 8 0 1 0 19.3 14a6.4 6.4 0 0 1-2.8.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function getDevIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 8h8M8 12h5M8 16h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="4" y="5" width="16" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function AppRouter() {
  const navigate = useNavigate();
  const location = useLocation();
  const [nightMode, setNightMode] = useState(false);
  const [sandboxActive, setSandboxActive] = useState(false);
  const [sandboxClaimCount, setSandboxClaimCount] = useState(0);
  const [sandboxProfile, setSandboxProfile] = useState<"winning" | "missing">("winning");
  const [sandboxRunId, setSandboxRunId] = useState("RUN-0000");
  const [headerPinned, setHeaderPinned] = useState(true);
  const [headerCompact, setHeaderCompact] = useState(false);
  const [headerProgress, setHeaderProgress] = useState(0);
  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole>("adjuster");
  const [displayName, setDisplayName] = useState("Alan Adjuster");
  const [selectedProfile, setSelectedProfile] = useState<WorkspaceProfileOption | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accessStatus, setAccessStatus] = useState<"active" | "payment_pending" | "provisioning">("active");
  const [devModeActive, setDevModeActive] = useState(false);
  const [devPreviewActive, setDevPreviewActive] = useState(false);
  const [devPreviewDevice, setDevPreviewDevice] = useState<DevPreviewDevice>("phone");
  const [viewportDevice, setViewportDevice] = useState<DevPreviewDevice>("desktop");

  useEffect(() => {
    const syncSandboxStatus = () => {
      void getSandboxStatus().then((status) => {
        setSandboxActive(status.active);
        setSandboxClaimCount(status.claimCount);
        setSandboxProfile(status.profile);
        setSandboxRunId(status.runId);
      });
    };

    const stored = window.localStorage.getItem("claims-os-theme");
    const applySession = (session = getWorkspaceSession()) => {
      setIsAuthenticated(session.isAuthenticated);
      setAccessStatus(session.accessStatus);
      setWorkspaceRole(session.role);
      setDisplayName(session.displayName);
      setSelectedProfile(getWorkspaceProfiles().find((profile) => profile.userId === session.userId) ?? null);
    };
    applySession();
    void refreshWorkspaceSession().then((session) => applySession(session));
    if (stored === "night") {
      setNightMode(true);
      document.documentElement.dataset.theme = "night";
    }
    setDevModeActive(readBooleanPreference(DEV_MODE_STORAGE_KEY));
    setDevPreviewActive(readBooleanPreference(DEV_PREVIEW_STORAGE_KEY));
    const detectedDevice = getAutomaticDeviceType();
    setViewportDevice(detectedDevice);
    const storedPreviewDevice = typeof window !== "undefined" ? window.localStorage.getItem(DEV_PREVIEW_DEVICE_STORAGE_KEY) : null;
    setDevPreviewDevice(storedPreviewDevice ? readDevPreviewDevice() : detectedDevice);
    document.documentElement.dataset.viewport = detectedDevice;
    syncSandboxStatus();
    window.addEventListener(SANDBOX_DATA_RESET_EVENT, syncSandboxStatus);
    let rafId = 0;
    const fullHeaderThreshold = 100;
    const easeHeaderProgress = (value: number) => 1 - (1 - value) ** 2.4;
    const updateHeaderState = () => {
      const rawProgress = Math.min(window.scrollY / fullHeaderThreshold, 1);
      const easedProgress = easeHeaderProgress(rawProgress);
      setHeaderProgress(easedProgress);
      setHeaderPinned(window.scrollY < 8);
      setHeaderCompact(window.scrollY > fullHeaderThreshold);
      rafId = 0;
    };
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateHeaderState);
    };
    const handleResize = () => {
      const detectedDeviceOnResize = getAutomaticDeviceType();
      setViewportDevice(detectedDeviceOnResize);
      document.documentElement.dataset.viewport = detectedDeviceOnResize;
      if (!window.localStorage.getItem(DEV_PREVIEW_DEVICE_STORAGE_KEY)) {
        setDevPreviewDevice(detectedDeviceOnResize);
      }
    };
    updateHeaderState();
    handleResize();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);
    const sessionEventName = getWorkspaceSessionEventName();
    const handleSessionChange = () => {
      applySession(getWorkspaceSession());
    };
    window.addEventListener(sessionEventName, handleSessionChange);
    return () => {
      window.removeEventListener(SANDBOX_DATA_RESET_EVENT, syncSandboxStatus);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener(sessionEventName, handleSessionChange);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  function toggleTheme() {
    const next = !nightMode;
    setNightMode(next);
    window.localStorage.setItem("claims-os-theme", next ? "night" : "day");
  }

  function toggleDevMode() {
    setDevModeActive((current) => {
      const next = !current;
      writeBooleanPreference(DEV_MODE_STORAGE_KEY, next);
      if (!next) {
        writeBooleanPreference(DEV_PREVIEW_STORAGE_KEY, false);
        setDevPreviewActive(false);
      }
      return next;
    });
  }

  function toggleDevPreview() {
    setDevPreviewActive((current) => {
      const next = !current;
      writeBooleanPreference(DEV_PREVIEW_STORAGE_KEY, next);
      if (next && devPreviewDevice === "phone") {
        navigate("/dashboard");
      }
      return next;
    });
  }

  function updateDevPreviewDevice(device: DevPreviewDevice) {
    setDevPreviewDevice(device);
    writeDevPreviewDevice(device);
    if (device === "desktop") {
      setDevPreviewActive(false);
      writeBooleanPreference(DEV_PREVIEW_STORAGE_KEY, false);
      return;
    }
    if (!devPreviewActive) {
      setDevPreviewActive(true);
      writeBooleanPreference(DEV_PREVIEW_STORAGE_KEY, true);
    }
    if (device === "phone") {
      navigate("/dashboard");
    }
  }

  async function toggleSandbox() {
    const status = sandboxActive ? await disableSandboxMode() : await enableSandboxMode();
    setSandboxActive(status.active);
    setSandboxClaimCount(status.claimCount);
    setSandboxProfile(status.profile);
    setSandboxRunId(status.runId);
    navigate("/dashboard");
  }

  async function updateSandboxProfile(profile: "winning" | "missing") {
    const status = await setSandboxPerformanceProfile(profile);
    setSandboxProfile(status.profile);
    setSandboxActive(status.active);
    setSandboxClaimCount(status.claimCount);
    setSandboxRunId(status.runId);
    navigate("/dashboard");
  }

  async function rerunSandbox() {
    const status = await randomizeSandboxMode();
    setSandboxActive(status.active);
    setSandboxClaimCount(status.claimCount);
    setSandboxProfile(status.profile);
    setSandboxRunId(status.runId);
    navigate("/dashboard");
  }

  async function handleSignOut() {
    await signOutWorkspace();
    navigate("/login");
  }

  async function handleWorkspaceSwitch(userId: string) {
    if (!userId) return;
    const nextSession = await signInWorkspaceProfile(userId);
    if (!nextSession) return;
    const nextProfile = getWorkspaceProfiles().find((profile) => profile.userId === userId);
    navigate((nextProfile?.role ?? nextSession.role) === "manager" ? "/manager" : "/dashboard");
  }

  const headerStyle = {
    "--header-progress": headerProgress.toString(),
  } as CSSProperties;
  const navigation = getNavigationForRole(workspaceRole);
  const effectiveDevice = devModeActive && devPreviewActive ? devPreviewDevice : viewportDevice;
  const bottomBarNavigation = useMemo(
    () => navigation.filter((item) => ["dashboard", "intake", "claims"].includes(item.id)),
    [navigation],
  );
  const shellNavigation = effectiveDevice === "phone" ? bottomBarNavigation : navigation;
  const showStandaloneAccess = location.pathname.startsWith("/access");
  const requiresEntry = !isAuthenticated || accessStatus !== "active";
  const devPreviewLabel = effectiveDevice === "tablet" ? "Tablet preview" : effectiveDevice === "phone" ? "Phone preview" : "Desktop preview";
  const showCompactFloatingHeader = effectiveDevice === "desktop";

  useEffect(() => {
    document.documentElement.dataset.effectiveDevice = effectiveDevice;
    document.body.dataset.effectiveDevice = effectiveDevice;
    document.body.dataset.viewportDevice = viewportDevice;
    window.dispatchEvent(new CustomEvent("claims-os-device-change"));
  }, [effectiveDevice, viewportDevice]);

  useEffect(() => {
    document.documentElement.dataset.theme = requiresEntry ? "night" : (nightMode ? "night" : "day");
  }, [nightMode, requiresEntry]);

  if (showStandaloneAccess) {
    return (
      <main className={`shell-main shell-main-auth shell-main-${effectiveDevice}`} data-effective-device={effectiveDevice}>
        <RouteErrorBoundary>
          <Routes>
            <Route path="/access" element={<AccessPortalPage />} />
          </Routes>
        </RouteErrorBoundary>
      </main>
    );
  }

  if (requiresEntry) {
    return (
      <main className={`shell-main shell-main-auth shell-main-${effectiveDevice}`} data-effective-device={effectiveDevice}>
        <RouteErrorBoundary>
          <Routes>
            <Route path="/login" element={<EntryPortalPage />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </RouteErrorBoundary>
      </main>
    );
  }

  return (
    <div className={`shell shell-device-${effectiveDevice}`} data-effective-device={effectiveDevice} data-viewport-device={viewportDevice}>
      <header className={`topbar topbar-device-${effectiveDevice} ${headerPinned ? "topbar-pinned" : "topbar-released"}`} style={headerStyle}>
        <span className="topbar-orb topbar-orb-left" aria-hidden="true" />
        <span className="topbar-orb topbar-orb-right" aria-hidden="true" />
        <span className="topbar-progress" aria-hidden="true" />
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <span className="brand-aura" />
              <span className="brand-veil" />
              <img className="brand-logo" src={nightMode ? logoDark : logoLight} alt="ALLin logo" />
            </div>
            <p>{selectedProfile?.workspaceLabel ?? `${workspaceRole === "manager" ? "Manager" : "Adjuster"} workspace`}</p>
          </div>
          <div className="topbar-actions">
            <div className="role-toggle role-toggle-select">
              <span className="role-toggle-label">{workspaceRole === "manager" ? "Manager Session" : "Adjuster Session"}</span>
              <select
                aria-label="Switch workspace session"
                value={selectedProfile?.userId ?? ""}
                onChange={(event) => handleWorkspaceSwitch(event.target.value)}
              >
                {getWorkspaceProfiles().map((profile) => (
                  <option key={profile.userId} value={profile.userId}>
                    {profile.displayName}
                  </option>
                ))}
              </select>
              <span className="role-toggle-helper">
                {selectedProfile?.displayName ?? displayName}
              </span>
            </div>
            <div className="sandbox-control">
              <button type="button" className={`sandbox-toggle sandbox-lab-toggle ${sandboxActive ? "active" : ""}`} onClick={() => void toggleSandbox()}>
                <span className="sandbox-toggle-dot" />
                <span className="sandbox-toggle-copy">
                  <span>{sandboxActive ? `Exit Sandbox Lab (${sandboxClaimCount} claims)` : "Launch Sandbox Lab"}</span>
                  <span className="sandbox-toggle-disclaimer">Randomly generated claim data</span>
                </span>
              </button>
              {sandboxActive ? (
                <div className="sandbox-profile-panel">
                  <span className="sandbox-run-chip">{sandboxRunId}</span>
                  <button
                    type="button"
                    className="sandbox-profile-button"
                    onClick={() => void rerunSandbox()}
                  >
                    Randomize all
                  </button>
                  <button
                    type="button"
                    className={`sandbox-profile-button positive ${sandboxProfile === "winning" ? "active" : ""}`}
                    onClick={() => void updateSandboxProfile("winning")}
                  >
                    Beating overall
                  </button>
                  <button
                    type="button"
                    className={`sandbox-profile-button negative ${sandboxProfile === "missing" ? "active" : ""}`}
                    onClick={() => void updateSandboxProfile("missing")}
                  >
                    Missing overall
                  </button>
                </div>
              ) : null}
            </div>
            <div className="dev-control">
              <button type="button" className={`theme-toggle dev-mode-toggle ${devModeActive ? "active" : ""}`} onClick={toggleDevMode}>
                <span className="theme-toggle-dot dev-mode-dot" />
                <span>{devModeActive ? "Dev Mode On" : "Dev Mode"}</span>
              </button>
              {devModeActive ? (
                <div className="dev-mode-panel">
                  <div className="dev-mode-panel-copy">
                    <strong>Developer tools</strong>
                    <span>Inspect the live app in a mobile frame and keep sandbox work close by.</span>
                  </div>
                  <div className="dev-mode-actions">
                    <button
                      type="button"
                      className={`sandbox-profile-button ${!devPreviewActive ? "active" : ""}`}
                      onClick={() => updateDevPreviewDevice("desktop")}
                    >
                      Desktop
                    </button>
                    <button
                      type="button"
                      className={`sandbox-profile-button positive ${devPreviewActive && devPreviewDevice === "phone" ? "active" : ""}`}
                      onClick={() => updateDevPreviewDevice("phone")}
                    >
                      Phone
                    </button>
                    <button
                      type="button"
                      className={`sandbox-profile-button ${devPreviewActive && devPreviewDevice === "tablet" ? "active" : ""}`}
                      onClick={() => updateDevPreviewDevice("tablet")}
                    >
                      Tablet
                    </button>
                    <button
                      type="button"
                      className={`sandbox-profile-button ${devPreviewActive ? "active" : ""}`}
                      onClick={toggleDevPreview}
                    >
                      {devPreviewActive ? "Hide preview" : "Show preview"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
            <button type="button" className={`theme-toggle ${nightMode ? "active" : ""}`} onClick={toggleTheme}>
              <span className="theme-toggle-dot" />
              <span>{nightMode ? "Night Mode" : "Day Mode"}</span>
            </button>
            <button type="button" className="theme-toggle" onClick={handleSignOut}>
              <span className="theme-toggle-dot" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>
      <div className={`floating-header-shell floating-header-shell-${effectiveDevice} ${headerCompact && showCompactFloatingHeader ? "visible" : ""}`} aria-hidden={!(headerCompact && showCompactFloatingHeader)}>
        <div className={`floating-header-pill floating-header-pill-${effectiveDevice}`}>
          <NavLink to="/dashboard" className={({ isActive }) => `floating-brand-mark ${isActive ? "active" : ""}`} aria-label="Go to dashboard">
            <img className="floating-brand-logo" src={nightMode ? logoDark : logoLight} alt="ALLin logo" />
          </NavLink>
          <nav className="floating-nav" aria-label="Compact navigation">
            {shellNavigation.map((item) => (
              <NavLink key={item.id} to={item.path} className={({ isActive }) => `floating-nav-link ${isActive ? "active" : ""}`} aria-label={item.label} data-nav-id={item.id}>
                <span className="floating-nav-glyph">{getNavIcon(item.id)}</span>
                <span className="floating-nav-tooltip">{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="floating-header-actions">
            <div className="floating-session">
              <select
                aria-label="Switch workspace session"
                value={selectedProfile?.userId ?? ""}
                onChange={(event) => handleWorkspaceSwitch(event.target.value)}
              >
                {getWorkspaceProfiles().map((profile) => (
                  <option key={profile.userId} value={profile.userId}>
                    {profile.displayName}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className={`floating-icon-button ${sandboxActive ? "active" : ""}`} onClick={() => void toggleSandbox()} aria-label="Toggle sandbox lab">
              <span>{getSandboxIcon()}</span>
              <span className="floating-nav-tooltip">{sandboxActive ? "Exit Sandbox" : "Launch Sandbox"}</span>
            </button>
            <button type="button" className={`floating-icon-button ${devModeActive ? "active" : ""}`} onClick={toggleDevMode} aria-label="Toggle developer mode">
              <span>{getDevIcon()}</span>
              <span className="floating-nav-tooltip">{devModeActive ? "Dev Mode On" : "Dev Mode"}</span>
            </button>
            <button type="button" className={`floating-icon-button ${nightMode ? "active" : ""}`} onClick={toggleTheme} aria-label="Toggle theme">
              <span>{getThemeIcon(nightMode)}</span>
              <span className="floating-nav-tooltip">{nightMode ? "Night Mode" : "Day Mode"}</span>
            </button>
            <button type="button" className="floating-signout-button" onClick={handleSignOut} aria-label="Sign out">
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
      <div className={`dev-preview-stage ${devModeActive && devPreviewActive ? "active" : ""}`}>
        {devModeActive && devPreviewActive ? (
          <div className="dev-preview-banner">
            <strong>{devPreviewLabel}</strong>
            <span>Viewing {location.pathname} inside the live responsive frame.</span>
          </div>
        ) : null}
        <div
          className={`dev-preview-frame ${devModeActive && devPreviewActive ? `device-${devPreviewDevice}` : `device-live-${viewportDevice}`}`}
          data-preview-device={effectiveDevice}
          data-effective-device={effectiveDevice}
          data-viewport-device={viewportDevice}
          data-dev-preview={devModeActive && devPreviewActive ? "true" : "false"}
        >
          <nav className="nav">
            {shellNavigation.map((item) => (
              <NavLink key={item.id} to={item.path} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`} data-nav-id={item.id}>
                <span className="nav-link-icon" aria-hidden="true">{getNavIcon(item.id)}</span>
                <span className="nav-link-label">{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <main className={`shell-main shell-main-${effectiveDevice}`} data-effective-device={effectiveDevice}>
            <RouteErrorBoundary>
              <Routes key={effectiveDevice}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/login" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/intake" element={<IntakePage />} />
                <Route path="/claims" element={<ClaimsPage />} />
                <Route path="/claims-browser" element={<ClaimsBrowserPage />} />
                <Route path="/photos" element={<PhotoReportsPage />} />
                <Route path="/manager" element={<ManagerPage />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </RouteErrorBoundary>
          </main>
        </div>
      </div>
    </div>
  );
}
