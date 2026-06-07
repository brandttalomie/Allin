import { useEffect, useState, type CSSProperties } from "react";
import { NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import logoLight from "../assets/logos/516B0028-6C02-415F-897F-EC41511F6338.png";
import logoDark from "../assets/logos/3047EA9D-1274-4483-B631-61EA0222B58F.png";
import { getNavigationForRole } from "./navigation";
import { DashboardPage } from "../modules/dashboard/DashboardPage";
import { IntakePage } from "../modules/intake/IntakePage";
import { ClaimsPage } from "../modules/claims/ClaimsPage";
import { ClaimsBrowserPage } from "../modules/claims/ClaimsBrowserPage";
import { ManagerPage } from "../modules/manager/ManagerPage";
import { TeleprompterPage } from "../modules/teleprompter/TeleprompterPage";
import { disableSandboxMode, enableSandboxMode, getSandboxStatus, randomizeSandboxMode, SANDBOX_DATA_RESET_EVENT, setSandboxPerformanceProfile } from "../services/api";
import { getWorkspaceSession, getWorkspaceSessionEventName, setWorkspaceSession, type WorkspaceRole } from "../services/session";

export function AppRouter() {
  const navigate = useNavigate();
  const location = useLocation();
  const [nightMode, setNightMode] = useState(false);
  const [sandboxActive, setSandboxActive] = useState(false);
  const [sandboxClaimCount, setSandboxClaimCount] = useState(0);
  const [sandboxProfile, setSandboxProfile] = useState<"winning" | "missing">("winning");
  const [sandboxRunId, setSandboxRunId] = useState("RUN-0000");
  const [headerPinned, setHeaderPinned] = useState(true);
  const [headerProgress, setHeaderProgress] = useState(0);
  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole>("adjuster");
  const [displayName, setDisplayName] = useState("Alex Adjuster");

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
    const session = getWorkspaceSession();
    setWorkspaceRole(session.role);
    setDisplayName(session.displayName);
    if (stored === "night") {
      setNightMode(true);
      document.documentElement.dataset.theme = "night";
    }
    syncSandboxStatus();
    window.addEventListener(SANDBOX_DATA_RESET_EVENT, syncSandboxStatus);
    const handleScroll = () => {
      const releaseThreshold = window.innerHeight * 0.25;
      const progress = Math.min(window.scrollY / Math.max(releaseThreshold, 1), 1);
      setHeaderProgress(progress);
      setHeaderPinned(window.scrollY < releaseThreshold);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll);
    const sessionEventName = getWorkspaceSessionEventName();
    const handleSessionChange = () => {
      const nextSession = getWorkspaceSession();
      setWorkspaceRole(nextSession.role);
      setDisplayName(nextSession.displayName);
    };
    window.addEventListener(sessionEventName, handleSessionChange);
    return () => {
      window.removeEventListener(SANDBOX_DATA_RESET_EVENT, syncSandboxStatus);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener(sessionEventName, handleSessionChange);
    };
  }, []);

  function toggleTheme() {
    const next = !nightMode;
    setNightMode(next);
    document.documentElement.dataset.theme = next ? "night" : "day";
    window.localStorage.setItem("claims-os-theme", next ? "night" : "day");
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

  function toggleWorkspaceRole() {
    const nextRole: WorkspaceRole = workspaceRole === "manager" ? "adjuster" : "manager";
    setWorkspaceSession({
      userId: nextRole === "manager" ? "user-manager-demo" : "user-adjuster-demo",
      role: nextRole,
      displayName: nextRole === "manager" ? "Morgan Manager" : "Alex Adjuster",
      email: nextRole === "manager" ? "morgan.manager@allin.demo" : "alex.adjuster@allin.demo",
      loginName: nextRole === "manager" ? "morgan.manager" : "alex.adjuster",
      identityProvider: "mock",
      authMode: "sso-ready",
    });
  }

  const headerStyle = {
    "--header-progress": headerProgress.toString(),
  } as CSSProperties;
  const navigation = getNavigationForRole(workspaceRole);
  const standaloneTeleprompter = location.pathname.startsWith("/teleprompter");

  if (standaloneTeleprompter) {
    return (
      <Routes>
        <Route path="/teleprompter" element={<TeleprompterPage />} />
      </Routes>
    );
  }

  return (
    <div className="shell">
      <header className={`topbar ${headerPinned ? "topbar-pinned" : "topbar-released"}`} style={headerStyle}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <img className="brand-logo" src={nightMode ? logoDark : logoLight} alt="AllIn logo" />
          </div>
          <p>AKA; Alan</p>
        </div>
        <div className="topbar-actions">
          <button type="button" className="role-toggle" onClick={toggleWorkspaceRole}>
            <span className="role-toggle-label">{workspaceRole === "manager" ? "Manager View" : "Adjuster View"}</span>
            <span className="role-toggle-name">{displayName}</span>
          </button>
          <div className="sandbox-control">
            <button type="button" className={`sandbox-toggle sandbox-lab-toggle ${sandboxActive ? "active" : ""}`} onClick={() => void toggleSandbox()}>
              <span className="sandbox-toggle-dot" />
              <span>{sandboxActive ? `Exit Sandbox Lab (${sandboxClaimCount} claims)` : "Launch Sandbox Lab"}</span>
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
          <button type="button" className={`theme-toggle ${nightMode ? "active" : ""}`} onClick={toggleTheme}>
            <span className="theme-toggle-dot" />
            <span>{nightMode ? "Night Mode" : "Day Mode"}</span>
          </button>
        </div>
      </header>
      <nav className="nav">
        {navigation.map((item) => (
          <NavLink key={item.id} to={item.path}>{item.label}</NavLink>
        ))}
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/intake" element={<IntakePage />} />
          <Route path="/claims" element={<ClaimsPage />} />
          <Route path="/claims-browser" element={<ClaimsBrowserPage />} />
          <Route path="/manager" element={<ManagerPage />} />
          <Route path="/teleprompter" element={<TeleprompterPage />} />
        </Routes>
      </main>
    </div>
  );
}
