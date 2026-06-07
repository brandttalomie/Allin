import { useState } from "react";
import { useNavigate } from "react-router-dom";
import logoDark from "../../assets/logos/3047EA9D-1274-4483-B631-61EA0222B58F.png";
import { grantWorkspaceAccessByLoginName, resolveWorkspaceLoginState, signInRegisteredWorkspaceUser } from "../../services/session";

export function EntryPortalPage() {
  const navigate = useNavigate();
  const [loginName, setLoginName] = useState("alan.adjuster");
  const [message, setMessage] = useState("");

  function moveIntoWorkspace(role: "adjuster" | "manager") {
    navigate(role === "manager" ? "/manager" : "/dashboard");
  }

  async function handleSignIn() {
    const resolution = resolveWorkspaceLoginState(loginName);
    if (resolution.state !== "ready") {
      setMessage(resolution.message);
      return;
    }
    const profile = await signInRegisteredWorkspaceUser(loginName);
    if (!profile) {
      setMessage("This login is not ready for workspace access yet.");
      return;
    }
    setMessage("");
    moveIntoWorkspace(profile.role);
  }

  async function handleGrantAccessTest() {
    const profile = await grantWorkspaceAccessByLoginName(loginName);
    if (!profile) {
      setMessage("Enter a valid login name before granting test access.");
      return;
    }
    setMessage("");
    moveIntoWorkspace(profile.role);
  }

  return (
    <section className="entry-shell">
      <div className="entry-shell-backdrop" aria-hidden="true" />
      <div className="entry-layout">
        <div className="entry-topbar">
          <button type="button" className="ghost-button button-with-icon" onClick={handleGrantAccessTest}>
            <span className="button-label">Grant Access Test</span>
            <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
          </button>
        </div>

        <section className="panel entry-auth-panel entry-split-panel">
          <aside className="entry-brand-panel">
            <div className="entry-brand-panel-glow" aria-hidden="true" />
            <div className="entry-logo-frame">
              <div className="entry-logo-wrap">
                <img src={logoDark} alt="AllIn logo" className="entry-logo entry-logo-dark" />
              </div>
            </div>
            <div className="entry-brand-copy">
              <h1>Welcome</h1>
              <p>Your all-in-one place for quality claims workflow, faster file notes, and cleaner team guidance.</p>
            </div>
            <div className="entry-brand-points">
              <article className="entry-brand-point">
                <span className="entry-brand-icon entry-brand-icon-blue" aria-hidden="true">O</span>
                <div>
                  <strong>Reduce friction</strong>
                  <span>Move claims faster with cleaner workflows, fewer repeated steps, and quicker next-action clarity.</span>
                </div>
              </article>
              <article className="entry-brand-point">
                <span className="entry-brand-icon entry-brand-icon-purple" aria-hidden="true">O</span>
                <div>
                  <strong>AI file-note support</strong>
                  <span>Use AI to quickly generate file notes around the most common quality and documentation needs.</span>
                </div>
              </article>
              <article className="entry-brand-point">
                <span className="entry-brand-icon entry-brand-icon-green" aria-hidden="true">O</span>
                <div>
                  <strong>Manager metrics and guidance</strong>
                  <span>Track MPS, quality survey measurements, and AI-guided coaching tools in one place.</span>
                </div>
              </article>
            </div>
          </aside>

          <section className="entry-form-panel">
            <div className="entry-kicker">AllIn</div>
            <div className="entry-form-copy">
              <h2>Employee sign in</h2>
              <p>Enter your login name to continue. Only registered users with active paid access can enter the workspace.</p>
            </div>

            <div className="entry-login-form">
              <label>
                Login name
                <input
                  value={loginName}
                  onChange={(event) => setLoginName(event.target.value)}
                placeholder="example: alan.adjuster"
                  autoComplete="username"
                />
              </label>
            </div>

            {message ? <div className="error-box">{message}</div> : null}

            <div className="note-preview entry-note-preview">
              Future-ready for username, VPN, and Okta-style access resolution.
            </div>

            <div className="entry-login-footer">
              <div className="manager-inline-actions">
                <button type="button" className="primary-button entry-submit-button button-with-icon" onClick={handleSignIn}>
                  <span className="button-label">Sign in</span>
                  <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
                </button>
                <button type="button" className="ghost-button entry-secondary-button button-with-icon" onClick={() => navigate("/access")}>
                  <span className="button-label">Need access?</span>
                  <span className="button-icon trailing" aria-hidden="true">+</span>
                </button>
              </div>
            </div>
          </section>
        </section>
      </div>
    </section>
  );
}
