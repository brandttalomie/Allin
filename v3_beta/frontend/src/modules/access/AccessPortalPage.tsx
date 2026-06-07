import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  AccessRequestRecord,
  CommercialDeveloperOverview,
  CommercialMetricPoint,
  CommercialPaymentRecord,
  CommercialSandboxState,
  LicensePlan,
  RegisteredWorkspaceUser,
} from "../../../../shared/src";
import logoDark from "../../assets/logos/3047EA9D-1274-4483-B631-61EA0222B58F.png";
import { activateAccessRequest, generateAccessPortalSandboxData, getAccessPortalPayload, submitAccessRequest } from "../../services/api";
import { registerWorkspaceUser, setRegisteredWorkspaceUserAccess } from "../../services/session";

type WizardStep = "info" | "plan" | "payment" | "confirmation";
type DeveloperStep = "overview" | "revenue" | "accounts" | "access" | "revoked";

interface RequestFormData {
  firstName: string;
  lastName: string;
  email: string;
  company: string;
  seats: number;
  notes: string;
  planType: string | null;
}

interface PaymentFormData {
  cardNumber: string;
  expiry: string;
  cvv: string;
  nameOnCard: string;
  billingZip: string;
}

const wizardSteps: Array<{ id: WizardStep; label: string; helper: string }> = [
  { id: "info", label: "Your Info", helper: "Workspace details" },
  { id: "plan", label: "Choose Plan", helper: "Select fit" },
  { id: "payment", label: "Payment", helper: "Activate access" },
  { id: "confirmation", label: "Confirmation", helper: "Next steps" },
];

const developerSteps: Array<{ id: DeveloperStep; label: string; helper: string }> = [
  { id: "overview", label: "Overview", helper: "Snapshot" },
  { id: "revenue", label: "Revenue", helper: "18-month trend" },
  { id: "accounts", label: "Accounts", helper: "Paid tenants" },
  { id: "access", label: "Access", helper: "Grant or revoke" },
  { id: "revoked", label: "Revoked", helper: "History" },
];

const initialRequestForm: RequestFormData = {
  firstName: "Avery",
  lastName: "Buyer",
  email: "avery.buyer@carrier.example",
  company: "New Carrier Workspace",
  seats: 12,
  notes: "Need adjuster workflows, manager oversight, and team onboarding.",
  planType: "plan-operations-pro",
};

const initialPaymentForm: PaymentFormData = {
  cardNumber: "",
  expiry: "",
  cvv: "",
  nameOnCard: "",
  billingZip: "",
};

const initialInviteDraft = {
  displayName: "",
  loginName: "",
  email: "",
  role: "adjuster" as RegisteredWorkspaceUser["role"],
};

function formatCardNumber(value: string) {
  const cleaned = value.replace(/\D/g, "").slice(0, 16);
  const chunks = cleaned.match(/.{1,4}/g);
  return chunks ? chunks.join(" ") : cleaned;
}

function formatExpiry(value: string) {
  const cleaned = value.replace(/\D/g, "").slice(0, 4);
  if (cleaned.length > 2) {
    return `${cleaned.slice(0, 2)}/${cleaned.slice(2)}`;
  }
  return cleaned;
}

function formatCvv(value: string) {
  return value.replace(/\D/g, "").slice(0, 4);
}

function formatZip(value: string) {
  return value.replace(/\D/g, "").slice(0, 10);
}

function deriveLoginName(email: string) {
  const [local] = email.trim().toLowerCase().split("@");
  return local || "manager";
}

export function AccessPortalPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [developerView, setDeveloperView] = useState(false);
  const [developerStep, setDeveloperStep] = useState<DeveloperStep>("overview");
  const [developerSearchQuery, setDeveloperSearchQuery] = useState("");
  const [selectedDeveloperLogin, setSelectedDeveloperLogin] = useState<string | null>(null);
  const [hoveredDeveloperLogin, setHoveredDeveloperLogin] = useState<string | null>(null);
  const [step, setStep] = useState<WizardStep>("info");
  const [requestForm, setRequestForm] = useState<RequestFormData>(initialRequestForm);
  const [paymentForm, setPaymentForm] = useState<PaymentFormData>(initialPaymentForm);
  const [inviteDraft, setInviteDraft] = useState(initialInviteDraft);
  const [plans, setPlans] = useState<LicensePlan[]>([]);
  const [requests, setRequests] = useState<AccessRequestRecord[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredWorkspaceUser[]>([]);
  const [paymentRecords, setPaymentRecords] = useState<CommercialPaymentRecord[]>([]);
  const [developerOverview, setDeveloperOverview] = useState<CommercialDeveloperOverview | null>(null);
  const [developerTimeline, setDeveloperTimeline] = useState<CommercialMetricPoint[]>([]);
  const [sandboxState, setSandboxState] = useState<CommercialSandboxState | null>(null);
  const [message, setMessage] = useState("");
  const [workspaceStatus, setWorkspaceStatus] = useState<Awaited<ReturnType<typeof getAccessPortalPayload>>["licenseSummary"] | null>(null);

  async function refreshAccessPortal() {
    setLoading(true);
    const payload = await getAccessPortalPayload();
    setPlans(payload.plans);
    setRequests(payload.accessRequests);
    setRegisteredUsers(payload.registeredUsers);
    setPaymentRecords(payload.paymentRecords);
    setDeveloperOverview(payload.developerOverview);
    setDeveloperTimeline(payload.developerTimeline);
    setSandboxState(payload.sandboxState);
    setWorkspaceStatus(payload.licenseSummary);
    setLoading(false);
  }

  useEffect(() => {
    void refreshAccessPortal();
  }, []);

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === requestForm.planType) ?? plans.find((plan) => plan.recommended) ?? plans[0] ?? null,
    [plans, requestForm.planType],
  );
  const currentStepIndex = wizardSteps.findIndex((entry) => entry.id === step);
  const grantedUsers = registeredUsers.filter((user) => user.accessGranted);
  const pendingUsers = registeredUsers.filter((user) => !user.accessGranted);
  const revokedUsers = registeredUsers.filter((user) => !user.accessGranted && user.lastGrantedAt);
  const neverGrantedUsers = registeredUsers.filter((user) => !user.accessGranted && !user.lastGrantedAt);
  const paidRequests = requests.filter((request) => request.status === "active" || request.status === "payment_received" || request.status === "provisioning");
  const recentPaymentRecords = paymentRecords.slice(0, 8);
  const latestRevenuePoints = developerTimeline.slice(-6);
  const timelineMaxRevenue = Math.max(...developerTimeline.map((point) => point.revenue), 1);
  const filteredDeveloperUsers = registeredUsers.filter((user) =>
    `${user.displayName} ${user.email} ${user.loginName}`.toLowerCase().includes(developerSearchQuery.trim().toLowerCase()),
  );
  const selectedDeveloperUser =
    filteredDeveloperUsers.find((user) => user.loginName === selectedDeveloperLogin)
    ?? registeredUsers.find((user) => user.loginName === selectedDeveloperLogin)
    ?? filteredDeveloperUsers[0]
    ?? registeredUsers[0]
    ?? null;
  const hoveredDeveloperUser =
    filteredDeveloperUsers.find((user) => user.loginName === hoveredDeveloperLogin)
    ?? registeredUsers.find((user) => user.loginName === hoveredDeveloperLogin)
    ?? null;
  const previewDeveloperUser = hoveredDeveloperUser ?? selectedDeveloperUser;
  const taxAmount = selectedPlan ? Number((selectedPlan.priceLabel.includes("$") ? Number(selectedPlan.priceLabel.replace(/[^0-9.]/g, "").split(".")[0]) * 0.1 : 0).toFixed(2)) : 0;

  function updateRequestForm<K extends keyof RequestFormData>(key: K, value: RequestFormData[K]) {
    setRequestForm((current) => ({ ...current, [key]: value }));
  }

  function updatePaymentForm<K extends keyof PaymentFormData>(key: K, value: PaymentFormData[K]) {
    setPaymentForm((current) => ({ ...current, [key]: value }));
  }

  function canProceed() {
    if (step === "info") {
      return Boolean(requestForm.firstName && requestForm.lastName && requestForm.email && requestForm.company);
    }
    if (step === "plan") {
      return Boolean(requestForm.planType);
    }
    if (step === "payment") {
      return Boolean(paymentForm.cardNumber && paymentForm.expiry.length === 5 && paymentForm.cvv.length >= 3 && paymentForm.nameOnCard && paymentForm.billingZip);
    }
    return true;
  }

  async function handlePaymentComplete() {
    if (!selectedPlan) return;
    setProcessingPayment(true);
    try {
      const request = await submitAccessRequest({
        companyName: requestForm.company,
        contactName: `${requestForm.firstName} ${requestForm.lastName}`.trim(),
        contactEmail: requestForm.email,
        requestedPlanId: selectedPlan.id,
        desiredSeatCount: requestForm.seats,
        notes: requestForm.notes,
      });
      await activateAccessRequest(request.id);

      const loginName = deriveLoginName(requestForm.email);
      registerWorkspaceUser({
        displayName: `${requestForm.firstName} ${requestForm.lastName}`.trim(),
        loginName,
        email: requestForm.email,
        role: "manager",
        invitedBy: "commercial",
      });
      setRegisteredWorkspaceUserAccess(loginName, true);
      setInviteDraft({
        displayName: "",
        loginName: "",
        email: "",
        role: "adjuster",
      });
      setMessage("Payment recorded and workspace access is ready.");
      setStep("confirmation");
      await refreshAccessPortal();
    } finally {
      setProcessingPayment(false);
    }
  }

  async function handleInviteUser() {
    const result = registerWorkspaceUser({
      displayName: inviteDraft.displayName,
      loginName: inviteDraft.loginName,
      email: inviteDraft.email,
      role: inviteDraft.role,
      invitedBy: deriveLoginName(requestForm.email),
    });
    if (!result) {
      setMessage("Enter a login name before adding a team member.");
      return;
    }
    setInviteDraft(initialInviteDraft);
    setMessage("Team member added. Grant access when ready.");
    await refreshAccessPortal();
  }

  async function handleToggleGranted(loginName: string, nextGranted: boolean) {
    setRegisteredWorkspaceUserAccess(loginName, nextGranted);
    setMessage(nextGranted ? "Access granted." : "Access removed.");
    await refreshAccessPortal();
  }

  async function handleSandboxCommercialRefresh() {
    setLoading(true);
    const payload = await generateAccessPortalSandboxData();
    setPlans(payload.plans);
    setRequests(payload.accessRequests);
    setRegisteredUsers(payload.registeredUsers);
    setPaymentRecords(payload.paymentRecords);
    setDeveloperOverview(payload.developerOverview);
    setDeveloperTimeline(payload.developerTimeline);
    setSandboxState(payload.sandboxState);
    setWorkspaceStatus(payload.licenseSummary);
    setLoading(false);
    setMessage("Sandbox developer view refreshed with randomized payments, revenue, and engagement for the last 18 months.");
  }

  function handleContinue() {
    if (!canProceed()) return;
    if (step === "info") {
      setStep("plan");
      return;
    }
    if (step === "plan") {
      setStep("payment");
      return;
    }
    if (step === "payment") {
      void handlePaymentComplete();
      return;
    }
    navigate("/login");
  }

  function handleBack() {
    if (step === "confirmation") {
      setStep("payment");
      return;
    }
    if (step === "payment") {
      setStep("plan");
      return;
    }
    if (step === "plan") {
      setStep("info");
      return;
    }
    navigate("/login");
  }

  function renderInfoStep() {
    return (
      <div className="request-access-step-shell">
        <div className="request-access-step-copy">
          <h2>Tell us about yourself</h2>
          <p>We’ll use this to set up the workspace owner, payment profile, and first access contact.</p>
        </div>
        <div className="form-grid request-access-form-grid">
          <label>
            First name
            <input value={requestForm.firstName} onChange={(event) => updateRequestForm("firstName", event.target.value)} placeholder="John" />
          </label>
          <label>
            Last name
            <input value={requestForm.lastName} onChange={(event) => updateRequestForm("lastName", event.target.value)} placeholder="Doe" />
          </label>
          <label className="full-span">
            Email address
            <input value={requestForm.email} onChange={(event) => updateRequestForm("email", event.target.value)} placeholder="john.doe@company.com" />
          </label>
          <label className="full-span">
            Company name
            <input value={requestForm.company} onChange={(event) => updateRequestForm("company", event.target.value)} placeholder="Acme Corporation" />
          </label>
        </div>
        <div className="request-access-security-card">
          <strong>Your data is secure.</strong>
          <span>We use controlled workspace activation and granted-user access before anyone enters the system.</span>
        </div>
      </div>
    );
  }

  function renderPlanStep() {
    return (
      <div className="request-access-step-shell">
        <div className="request-access-step-copy">
          <h2>Choose your plan</h2>
          <p>Select the plan that best fits your team size and rollout needs.</p>
        </div>
        <div className="request-access-plan-grid">
          {plans.map((plan) => (
            <button
              key={plan.id}
              type="button"
              className={`request-access-plan-card ${requestForm.planType === plan.id ? "active" : ""}`}
              onClick={() => updateRequestForm("planType", plan.id)}
            >
              {plan.recommended ? <span className="request-access-plan-badge">Most Popular</span> : null}
              <div className="request-access-plan-icon">{plan.name.charAt(0)}</div>
              <strong>{plan.name}</strong>
              <div className="request-access-plan-price">{plan.priceLabel}</div>
              <p>{plan.description}</p>
              <ul className="request-access-feature-list">
                {plan.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </button>
          ))}
        </div>
        <div className="request-access-includes">
          <strong>All plans include</strong>
          <span>Guided claim workflows, generated file notes, adjuster dashboard access, and manager oversight tools.</span>
        </div>
      </div>
    );
  }

  function renderPaymentStep() {
    return (
      <div className="request-access-payment-grid">
        <div className="request-access-step-shell">
          <div className="request-access-step-copy">
            <h2>Payment details</h2>
            <p>Complete payment to activate the workspace and unlock user access management.</p>
          </div>
          <div className="form-grid request-access-form-grid">
            <label className="full-span">
              Card number
              <input value={paymentForm.cardNumber} onChange={(event) => updatePaymentForm("cardNumber", formatCardNumber(event.target.value))} placeholder="1234 5678 9012 3456" />
            </label>
            <label>
              Expiry
              <input value={paymentForm.expiry} onChange={(event) => updatePaymentForm("expiry", formatExpiry(event.target.value))} placeholder="MM/YY" />
            </label>
            <label>
              CVV
              <input value={paymentForm.cvv} onChange={(event) => updatePaymentForm("cvv", formatCvv(event.target.value))} placeholder="123" />
            </label>
            <label className="full-span">
              Name on card
              <input value={paymentForm.nameOnCard} onChange={(event) => updatePaymentForm("nameOnCard", event.target.value)} placeholder="John Doe" />
            </label>
            <label className="full-span">
              Billing ZIP
              <input value={paymentForm.billingZip} onChange={(event) => updatePaymentForm("billingZip", formatZip(event.target.value))} placeholder="12345" />
            </label>
          </div>
          <div className="request-access-security-card request-access-security-card-green">
            <strong>Secure payment handling</strong>
            <span>Your workspace remains locked until payment is completed and access is explicitly granted.</span>
          </div>
        </div>

        <aside className="request-access-order-card">
          <h3>Order Summary</h3>
          <div className="request-access-order-row">
            <span>Plan</span>
            <strong>{selectedPlan?.name ?? "Not selected"}</strong>
          </div>
          <div className="request-access-order-row">
            <span>Seats</span>
            <strong>{requestForm.seats}</strong>
          </div>
          <div className="request-access-order-row">
            <span>Subtotal</span>
            <strong>{selectedPlan?.priceLabel ?? "--"}</strong>
          </div>
          <div className="request-access-order-row">
            <span>Estimated tax</span>
            <strong>${taxAmount.toFixed(2)}</strong>
          </div>
          <div className="request-access-order-row request-access-order-row-total">
            <span>Total</span>
            <strong>{selectedPlan?.priceLabel ?? "--"}</strong>
          </div>
          <div className="request-access-guarantee">Activation includes workspace setup, manager access, and access-grant controls.</div>
        </aside>
      </div>
    );
  }

  function renderConfirmationStep() {
    const managerLogin = deriveLoginName(requestForm.email);
    return (
      <div className="request-access-confirm-shell">
        <div className="request-access-success-mark">OK</div>
        <div className="request-access-step-copy request-access-step-copy-center">
          <h2>Welcome to ALLin</h2>
          <p>Your workspace has been activated. The manager login is ready, and you can start inviting additional users below.</p>
        </div>

        <div className="request-access-account-card">
          <div className="request-access-order-row">
            <span>Company</span>
            <strong>{requestForm.company}</strong>
          </div>
          <div className="request-access-order-row">
            <span>Workspace owner</span>
            <strong>{requestForm.firstName} {requestForm.lastName}</strong>
          </div>
          <div className="request-access-order-row">
            <span>Manager login</span>
            <strong>{managerLogin}</strong>
          </div>
          <div className="request-access-order-row">
            <span>Selected plan</span>
            <strong>{selectedPlan?.name ?? "--"}</strong>
          </div>
        </div>

        <div className="request-access-confirm-grid">
          <section className="panel access-mini-panel">
            <h3 style={{ marginTop: 0 }}>Add team members</h3>
            <div className="form-grid request-access-form-grid">
              <label>
                Full name
                <input value={inviteDraft.displayName} onChange={(event) => setInviteDraft((current) => ({ ...current, displayName: event.target.value }))} />
              </label>
              <label>
                Login name
                <input value={inviteDraft.loginName} onChange={(event) => setInviteDraft((current) => ({ ...current, loginName: event.target.value }))} />
              </label>
              <label>
                Email
                <input value={inviteDraft.email} onChange={(event) => setInviteDraft((current) => ({ ...current, email: event.target.value }))} />
              </label>
              <label>
                Role
                <select value={inviteDraft.role} onChange={(event) => setInviteDraft((current) => ({ ...current, role: event.target.value as RegisteredWorkspaceUser["role"] }))}>
                  <option value="adjuster">Adjuster</option>
                  <option value="manager">Manager</option>
                </select>
              </label>
            </div>
            <div className="manager-inline-actions" style={{ marginTop: 16 }}>
              <button type="button" className="primary-button button-with-icon" onClick={() => void handleInviteUser()}>
                <span className="button-label">Add user</span>
                <span className="button-icon trailing" aria-hidden="true">+</span>
              </button>
            </div>
          </section>

          <section className="panel access-mini-panel">
            <h3 style={{ marginTop: 0 }}>Grant access</h3>
            <div className="list">
              {registeredUsers.map((user) => (
                <div key={user.id} className="history-row">
                  <div className="prominent-row">
                    <strong>{user.displayName}</strong>
                    <span className={`metric-pill metric-pill-${user.accessGranted ? "green" : "yellow"}`}>
                      {user.accessGranted ? "granted" : "pending"}
                    </span>
                  </div>
                  <div className="muted" style={{ marginTop: 6 }}>
                    {user.loginName} | {user.role}
                  </div>
                  <div className="manager-inline-actions" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className={`${user.accessGranted ? "ghost-button" : "primary-button"} button-with-icon`}
                      onClick={() => void handleToggleGranted(user.loginName, !user.accessGranted)}
                    >
                      <span className="button-label">{user.accessGranted ? "Remove access" : "Grant access"}</span>
                      <span className="button-icon trailing" aria-hidden="true">{user.accessGranted ? "-" : "\u2192"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  function renderDeveloperView() {
    const developerStepIndex = developerSteps.findIndex((entry) => entry.id === developerStep);
    return (
      <div className="request-access-developer-shell">
        <section className="panel access-mini-panel request-access-dev-banner">
          <div>
            <h3 style={{ margin: 0 }}>Developer revenue and engagement view</h3>
            <div className="muted" style={{ marginTop: 6 }}>
              Use this view to monitor paid workspaces, payment history, revenue movement, and actual user engagement before access is granted.
            </div>
          </div>
          <div className="manager-inline-actions">
            <button type="button" className="ghost-button button-with-icon" onClick={() => void handleSandboxCommercialRefresh()}>
              <span className="button-label">Generate sandbox payments</span>
              <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
            </button>
          </div>
          <div className="request-access-dev-banner-meta">
            <span>Mode: {sandboxState?.mode ?? "seeded"}</span>
            <span>Window: {sandboxState?.windowMonths ?? 18} months</span>
            <span>{sandboxState?.active ? "Sandbox data active" : "Seeded commercial baseline"}</span>
          </div>
        </section>

        <div className="request-access-dev-wizard">
          {developerSteps.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              className={`request-access-dev-step ${developerStep === entry.id ? "active" : index < developerStepIndex ? "complete" : ""}`}
              onClick={() => setDeveloperStep(entry.id)}
            >
              <span className="request-access-dev-step-bubble">{index + 1}</span>
              <span className="request-access-dev-step-copy">
                <strong>{entry.label}</strong>
                <span>{entry.helper}</span>
              </span>
            </button>
          ))}
        </div>

        {developerStep === "overview" ? (
          <>
            <div className="request-access-command-grid">
              <article className="request-access-command-card emerald">
                <span>Total revenue</span>
                <strong>${developerOverview?.totalRevenue18Months.toLocaleString() ?? "0"}</strong>
                <small>${developerOverview?.averageMonthlyRevenue.toLocaleString() ?? "0"} average month</small>
              </article>
              <article className="request-access-command-card blue">
                <span>Active users</span>
                <strong>{grantedUsers.length}</strong>
                <small>{developerOverview?.monthlyActiveUsers ?? 0} monthly active</small>
              </article>
              <article className="request-access-command-card purple">
                <span>ARPU</span>
                <strong>${grantedUsers.length ? Math.round((developerOverview?.currentMonthlyRevenue ?? 0) / grantedUsers.length) : 0}</strong>
                <small>revenue per granted user</small>
              </article>
              <article className="request-access-command-card amber">
                <span>Conversion</span>
                <strong>{Math.round((grantedUsers.length / Math.max(registeredUsers.length, 1)) * 100)}%</strong>
                <small>{paidRequests.length} paid accounts live</small>
              </article>
            </div>

            <div className="request-access-overview-analytics-grid">
              <section className="panel access-mini-panel">
                <div className="section-heading">
                  <div>
                    <h3 style={{ margin: 0 }}>Revenue and user analytics</h3>
                    <div className="muted" style={{ marginTop: 6 }}>
                      A tighter command-center read on revenue growth, account posture, and user activity.
                    </div>
                  </div>
                </div>
                <div className="request-access-overview-chart-card">
                  <div className="request-access-overview-chart-grid" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="mini-chart-legend request-access-chart-legend">
                    <span className="mini-chart-legend-chip">
                      <span className="mini-chart-legend-dot revenue" />
                      Revenue
                    </span>
                    <span className="mini-chart-legend-chip">
                      <span className="mini-chart-legend-dot users" />
                      Active users
                    </span>
                  </div>
                  <div className="request-access-overview-lines">
                    {latestRevenuePoints.map((point) => (
                      <div key={`overview-point-${point.monthLabel}`} className="request-access-overview-line-column">
                        <div className="request-access-overview-line-meta">
                          <strong>${Math.round(point.revenue / 1000)}k</strong>
                          <span>{point.monthlyActiveUsers} users</span>
                        </div>
                        <div className="request-access-overview-line-stack">
                          <div
                            className="request-access-overview-line-bar revenue"
                            style={{ height: `${Math.max(20, (point.revenue / timelineMaxRevenue) * 148)}px` }}
                          />
                          <div
                            className="request-access-overview-line-bar users"
                            style={{ height: `${Math.max(12, (point.monthlyActiveUsers / Math.max(developerOverview?.monthlyActiveUsers ?? 1, 1)) * 84)}px` }}
                          />
                        </div>
                        <div className="request-access-overview-line-label">{point.monthLabel}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="request-access-overview-grid">
                  <div className="request-access-overview-tile">
                    <span>Paid accounts</span>
                    <strong>{paidRequests.length}</strong>
                  </div>
                  <div className="request-access-overview-tile">
                    <span>Granted</span>
                    <strong>{grantedUsers.length}</strong>
                  </div>
                  <div className="request-access-overview-tile">
                    <span>Revoked</span>
                    <strong>{revokedUsers.length}</strong>
                  </div>
                  <div className="request-access-overview-tile">
                    <span>Pending</span>
                    <strong>{neverGrantedUsers.length}</strong>
                  </div>
                </div>
              </section>

              <section className="panel access-mini-panel">
                <div className="section-heading">
                  <div>
                    <h3 style={{ margin: 0 }}>Access control panel</h3>
                    <div className="muted" style={{ marginTop: 6 }}>
                      Search users, inspect status, and manage access from one place.
                    </div>
                  </div>
                </div>
                <div className="request-access-control-search">
                  <input
                    value={developerSearchQuery}
                    onChange={(event) => setDeveloperSearchQuery(event.target.value)}
                    placeholder="Search users..."
                  />
                </div>
                <div className="request-access-control-shell">
                  <div className="request-access-control-list">
                    {filteredDeveloperUsers.length ? filteredDeveloperUsers.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        className={`request-access-control-user ${selectedDeveloperUser?.loginName === user.loginName ? "active" : ""}`}
                        onClick={() => setSelectedDeveloperLogin(user.loginName)}
                        onMouseEnter={() => setHoveredDeveloperLogin(user.loginName)}
                        onMouseLeave={() => setHoveredDeveloperLogin((current) => current === user.loginName ? null : current)}
                        onFocus={() => setHoveredDeveloperLogin(user.loginName)}
                        onBlur={() => setHoveredDeveloperLogin((current) => current === user.loginName ? null : current)}
                      >
                        <div className="request-access-control-avatar">
                          {user.displayName.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                        </div>
                        <div className="request-access-control-copy">
                          <div className="prominent-row">
                            <strong>{user.displayName}</strong>
                            <span className={`metric-pill metric-pill-${user.accessGranted ? "green" : user.lastGrantedAt ? "red" : "yellow"}`}>
                              {user.accessGranted ? "active" : user.lastGrantedAt ? "revoked" : "pending"}
                            </span>
                          </div>
                          <div className="muted" style={{ marginTop: 6 }}>
                            {user.email}
                          </div>
                          <div className="request-access-control-hover-insights" aria-hidden="true">
                            <span>{user.loginName}</span>
                            <span>{user.role}</span>
                            <span>{user.lastGrantedAt ? new Date(user.lastGrantedAt).toLocaleDateString() : "Not yet granted"}</span>
                          </div>
                        </div>
                      </button>
                    )) : (
                      <div className="history-row">
                        <strong>No users found</strong>
                        <div className="muted" style={{ marginTop: 6 }}>Try a different search.</div>
                      </div>
                    )}
                  </div>
                  {previewDeveloperUser ? (
                    <div className="request-access-control-detail">
                      {hoveredDeveloperUser ? (
                        <div className="request-access-hover-preview" aria-live="polite">
                          <span className="request-access-hover-preview-label">Hover insights</span>
                          <strong>{hoveredDeveloperUser.displayName}</strong>
                          <div className="request-access-hover-preview-grid">
                            <span>{hoveredDeveloperUser.loginName}</span>
                            <span>{hoveredDeveloperUser.role}</span>
                            <span>{hoveredDeveloperUser.lastGrantedAt ? new Date(hoveredDeveloperUser.lastGrantedAt).toLocaleDateString() : "Not yet granted"}</span>
                          </div>
                        </div>
                      ) : null}
                      <div className="request-access-control-detail-header">
                        <div className="request-access-control-avatar large">
                          {previewDeveloperUser.displayName.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                        </div>
                        <div className="request-access-control-detail-copy">
                          <div className="prominent-row">
                            <strong>{previewDeveloperUser.displayName}</strong>
                            <span className={`metric-pill metric-pill-${previewDeveloperUser.accessGranted ? "green" : previewDeveloperUser.lastGrantedAt ? "red" : "yellow"}`}>
                              {previewDeveloperUser.accessGranted ? "active" : previewDeveloperUser.lastGrantedAt ? "revoked" : "pending"}
                            </span>
                          </div>
                          <div className="muted" style={{ marginTop: 6 }}>
                            {previewDeveloperUser.email}
                          </div>
                        </div>
                      </div>
                      <div className="request-access-overview-grid compact" style={{ marginTop: 16 }}>
                        <div className="request-access-overview-tile request-access-overview-tile-detail">
                          <span>Login</span>
                          <strong>{previewDeveloperUser.loginName}</strong>
                        </div>
                        <div className="request-access-overview-tile request-access-overview-tile-detail">
                          <span>Role</span>
                          <strong>{previewDeveloperUser.role}</strong>
                        </div>
                        <div className="request-access-overview-tile request-access-overview-tile-detail">
                          <span>Email</span>
                          <strong>{previewDeveloperUser.email}</strong>
                        </div>
                        <div className="request-access-overview-tile request-access-overview-tile-detail">
                          <span>Last granted</span>
                          <strong>{previewDeveloperUser.lastGrantedAt ? new Date(previewDeveloperUser.lastGrantedAt).toLocaleDateString() : "Not yet"}</strong>
                        </div>
                      </div>
                      <div className="request-access-control-activity-strip">
                        <div className="request-access-control-activity-item">
                          <span>Access state</span>
                          <strong>{previewDeveloperUser.accessGranted ? "Granted" : previewDeveloperUser.lastGrantedAt ? "Revoked" : "Pending setup"}</strong>
                        </div>
                        <div className="request-access-control-activity-item">
                          <span>Workspace role</span>
                          <strong>{previewDeveloperUser.role === "manager" ? "Manager controls" : "Adjuster workspace"}</strong>
                        </div>
                      </div>
                      <div className="manager-inline-actions" style={{ marginTop: 16 }}>
                        <button
                          type="button"
                          className={`${previewDeveloperUser.accessGranted ? "danger-button" : "primary-button"} button-with-icon`}
                          onClick={() => void handleToggleGranted(previewDeveloperUser.loginName, !previewDeveloperUser.accessGranted)}
                        >
                          <span className="button-label">{previewDeveloperUser.accessGranted ? "Revoke access" : "Grant access"}</span>
                          <span className="button-icon trailing" aria-hidden="true">{previewDeveloperUser.accessGranted ? "!" : "\u2192"}</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>
            </div>

            <div className="request-access-developer-grid">
              <section className="panel access-mini-panel">
                <div className="section-heading">
                  <div>
                    <h3 style={{ margin: 0 }}>Recent payments</h3>
                    <div className="muted" style={{ marginTop: 6 }}>
                      Latest transactions visible from the backend commercial side.
                    </div>
                  </div>
                </div>
                <div className="list" style={{ marginTop: 16 }}>
                  {recentPaymentRecords.slice(0, 4).map((payment) => (
                    <div key={payment.id} className="history-row">
                      <div className="prominent-row">
                        <strong>{payment.companyName}</strong>
                        <span className="metric-pill metric-pill-green">${payment.amount.toLocaleString()}</span>
                      </div>
                      <div className="muted" style={{ marginTop: 6 }}>
                        {payment.paymentMethod} | {payment.billingInterval} | {new Date(payment.processedAt).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="panel access-mini-panel">
                <div className="section-heading">
                  <div>
                    <h3 style={{ margin: 0 }}>Insight workflow</h3>
                    <div className="muted" style={{ marginTop: 6 }}>
                      Use overview to monitor revenue, spot access issues, and jump straight into account or access action.
                    </div>
                  </div>
                </div>
                <div className="request-access-insight-list">
                  <div className="request-access-insight-item">
                    <strong>Revenue growth</strong>
                    <span>See whether the latest six months are staying above the long-window average.</span>
                  </div>
                  <div className="request-access-insight-item">
                    <strong>Access control</strong>
                    <span>Search users, inspect live status, and grant or revoke from the same panel.</span>
                  </div>
                  <div className="request-access-insight-item">
                    <strong>Sandbox testing</strong>
                    <span>Refresh fake payments and engagement to stress-test the developer side before rollout.</span>
                  </div>
                </div>
              </section>
            </div>
          </>
        ) : null}

        {developerStep === "revenue" ? (
          <div className="request-access-developer-grid">
            <section className="panel access-mini-panel">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Revenue trend</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Compact monthly view of revenue, active users, and engagement across the last 18 months.
                  </div>
                </div>
              </div>
              <div className="request-access-revenue-chart">
                <div className="request-access-revenue-chart-grid" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div className="mini-chart-legend request-access-chart-legend">
                  <span className="mini-chart-legend-chip">
                    <span className="mini-chart-legend-dot revenue-blue" />
                    Monthly revenue
                  </span>
                  <span className="mini-chart-legend-chip">
                    <span className="mini-chart-legend-dot engagement" />
                    Engagement %
                  </span>
                </div>
                <div className="request-access-revenue-bars">
                  {latestRevenuePoints.map((point) => (
                    <div key={point.monthLabel} className="request-access-revenue-bar-group">
                      <div className="request-access-revenue-bar-meta-top">
                        <strong>${Math.round(point.revenue / 1000)}k</strong>
                        <span>{point.engagementRate}%</span>
                      </div>
                      <div
                        className="request-access-revenue-bar"
                        style={{ height: `${Math.max(18, (point.revenue / timelineMaxRevenue) * 190)}px` }}
                      />
                      <div className="request-access-revenue-bar-label">{point.monthLabel}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="request-access-revenue-mini-grid">
                {latestRevenuePoints.map((point) => (
                  <article key={`${point.monthLabel}-mini`} className="request-access-revenue-mini-card">
                    <strong>{point.monthLabel}</strong>
                    <span>${point.revenue.toLocaleString()}</span>
                    <small>{point.paymentsCollected} payments | {point.monthlyActiveUsers} active users</small>
                  </article>
                ))}
              </div>
            </section>

            <section className="panel access-mini-panel">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Revenue drilldown</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Supporting metrics for payment volume, average monthly revenue, and current adoption.
                  </div>
                </div>
              </div>
              <div className="request-access-overview-grid">
                <div className="request-access-overview-tile">
                  <span>Average monthly revenue</span>
                  <strong>${developerOverview?.averageMonthlyRevenue.toLocaleString() ?? "0"}</strong>
                </div>
                <div className="request-access-overview-tile">
                  <span>Monthly active users</span>
                  <strong>{developerOverview?.monthlyActiveUsers ?? 0}</strong>
                </div>
                <div className="request-access-overview-tile">
                  <span>Active subscriptions</span>
                  <strong>{developerOverview?.activeSubscriptions ?? 0}</strong>
                </div>
                <div className="request-access-overview-tile">
                  <span>Last payment</span>
                  <strong>{developerOverview?.lastPaymentAt ? new Date(developerOverview.lastPaymentAt).toLocaleDateString() : "n/a"}</strong>
                </div>
              </div>
              <div className="list" style={{ marginTop: 16 }}>
                {recentPaymentRecords.slice(0, 5).map((payment) => (
                  <div key={`revenue-${payment.id}`} className="history-row">
                    <div className="prominent-row">
                      <strong>{payment.companyName}</strong>
                      <span className="metric-pill metric-pill-green">${payment.amount.toLocaleString()}</span>
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      {payment.paymentMethod} | {payment.billingInterval} | {new Date(payment.processedAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : null}

        {developerStep === "accounts" ? (
          <div className="request-access-developer-grid">
            <section className="panel access-mini-panel">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Paid service accounts</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Customers or tenant requests that have cleared payment and are eligible for live access.
                  </div>
                </div>
              </div>
              <div className="list" style={{ marginTop: 16 }}>
                {paidRequests.length ? paidRequests.map((request) => (
                  <div key={request.id} className="history-row">
                    <div className="prominent-row">
                      <strong>{request.companyName}</strong>
                      <span className="metric-pill metric-pill-green">{request.status.replace(/_/g, " ")}</span>
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      {request.contactName} | {request.contactEmail}
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      Seats: {request.desiredSeatCount} | Plan: {plans.find((plan) => plan.id === request.requestedPlanId)?.name ?? request.requestedPlanId}
                    </div>
                  </div>
                )) : (
                  <div className="history-row">
                    <strong>No paid accounts yet</strong>
                    <div className="muted" style={{ marginTop: 6 }}>Once payment is completed, paid workspaces will appear here.</div>
                  </div>
                )}
              </div>
            </section>

            <section className="panel access-mini-panel">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Recent payments</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Useful when you need to confirm exactly who paid and when.
                  </div>
                </div>
              </div>
              <div className="list" style={{ marginTop: 16 }}>
                {recentPaymentRecords.map((payment) => (
                  <div key={payment.id} className="history-row">
                    <div className="prominent-row">
                      <strong>{payment.companyName}</strong>
                      <span className="metric-pill metric-pill-green">{payment.status}</span>
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      ${payment.amount.toLocaleString()} | {payment.seatCount} seats
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      {payment.paidBy} | {new Date(payment.processedAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : null}

        {developerStep === "access" ? (
          <div className="request-access-developer-grid">
            <section className="panel access-mini-panel">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Granted users</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Active users currently allowed into paid workspaces.
                  </div>
                </div>
              </div>
              <div className="list" style={{ marginTop: 16 }}>
                {grantedUsers.length ? grantedUsers.map((user) => (
                  <div key={user.id} className="history-row">
                    <div className="prominent-row">
                      <strong>{user.displayName}</strong>
                      <span className="metric-pill metric-pill-green">granted</span>
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      {user.loginName} | {user.email}
                    </div>
                    <div className="manager-inline-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="danger-button button-with-icon"
                        onClick={() => void handleToggleGranted(user.loginName, false)}
                      >
                        <span className="button-label">Revoke access</span>
                        <span className="button-icon trailing" aria-hidden="true">!</span>
                      </button>
                    </div>
                  </div>
                )) : (
                  <div className="history-row">
                    <strong>No granted users yet</strong>
                    <div className="muted" style={{ marginTop: 6 }}>Grant access to a registered user after payment to let them into the app.</div>
                  </div>
                )}
              </div>
            </section>

            <section className="panel access-mini-panel">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Pending access queue</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Registered users who still need manual approval.
                  </div>
                </div>
              </div>
              <div className="list" style={{ marginTop: 16 }}>
                {neverGrantedUsers.length ? neverGrantedUsers.map((user) => (
                  <div key={user.id} className="history-row">
                    <div className="prominent-row">
                      <strong>{user.displayName}</strong>
                      <span className="metric-pill metric-pill-yellow">pending</span>
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      {user.loginName} | {user.role}
                    </div>
                    <div className="manager-inline-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="primary-button button-with-icon"
                        onClick={() => void handleToggleGranted(user.loginName, true)}
                      >
                        <span className="button-label">Grant access</span>
                        <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
                      </button>
                    </div>
                  </div>
                )) : (
                  <div className="history-row">
                    <strong>No pending users</strong>
                    <div className="muted" style={{ marginTop: 6 }}>Everyone registered is either granted or previously revoked.</div>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : null}

        {developerStep === "revoked" ? (
          <div className="request-access-developer-grid">
            <section className="panel access-mini-panel">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Previously revoked</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    People who had access before and were later removed.
                  </div>
                </div>
              </div>
              <div className="list" style={{ marginTop: 16 }}>
                {revokedUsers.length ? revokedUsers.map((user) => (
                  <div key={user.id} className="history-row">
                    <div className="prominent-row">
                      <strong>{user.displayName}</strong>
                      <span className="metric-pill metric-pill-red">revoked</span>
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      {user.loginName} | last granted {user.lastGrantedAt ? new Date(user.lastGrantedAt).toLocaleDateString() : "n/a"}
                    </div>
                    <div className="manager-inline-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="ghost-button button-with-icon"
                        onClick={() => void handleToggleGranted(user.loginName, true)}
                      >
                        <span className="button-label">Restore access</span>
                        <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
                      </button>
                    </div>
                  </div>
                )) : (
                  <div className="history-row">
                    <strong>No revoked users yet</strong>
                    <div className="muted" style={{ marginTop: 6 }}>Revoked user history will show here once access has been removed from someone.</div>
                  </div>
                )}
              </div>
            </section>

            <section className="panel access-mini-panel">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Revocation guidance</h3>
                  <div className="muted" style={{ marginTop: 6 }}>
                    Use this view to verify who was removed, who can be restored, and whether the tenant still has active paid seats behind them.
                  </div>
                </div>
              </div>
              <div className="request-access-overview-grid">
                <div className="request-access-overview-tile">
                  <span>Revoked users</span>
                  <strong>{revokedUsers.length}</strong>
                </div>
                <div className="request-access-overview-tile">
                  <span>Granted users</span>
                  <strong>{grantedUsers.length}</strong>
                </div>
                <div className="request-access-overview-tile">
                  <span>Paid accounts</span>
                  <strong>{paidRequests.length}</strong>
                </div>
                <div className="request-access-overview-tile">
                  <span>Pending users</span>
                  <strong>{neverGrantedUsers.length}</strong>
                </div>
              </div>
            </section>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section className="entry-shell request-access-shell">
      <div className="entry-shell-backdrop" aria-hidden="true" />
      <div className="request-access-orb request-access-orb-left" aria-hidden="true" />
      <div className="request-access-orb request-access-orb-right" aria-hidden="true" />
      <div className="entry-layout request-access-layout">
        <section className="panel request-access-panel">
          <header className="request-access-header">
            <div className="request-access-toprow">
              <div className="manager-inline-actions">
                <button type="button" className="ghost-button button-with-icon" onClick={developerView ? () => setDeveloperView(false) : handleBack}>
                  <span className="button-icon" aria-hidden="true">{"\u2190"}</span>
                  <span className="button-label">{developerView ? "Back to customer view" : "Back"}</span>
                </button>
                <button
                  type="button"
                  className={`ghost-button request-access-dev-toggle button-with-icon ${developerView ? "active" : ""}`}
                  onClick={() => setDeveloperView((current) => !current)}
                >
                  <span className="button-label">Developer view</span>
                  <span className="button-icon" aria-hidden="true">{developerView ? "DEV" : "UI"}</span>
                </button>
              </div>
              <div className="request-access-help">Need help? <span>Contact support</span></div>
            </div>

            <div className="request-access-brandrow">
              <div className="request-access-brandcopy">
                <div className="entry-kicker">ALLin Enterprise</div>
                <h1>Request Access</h1>
                <p>Move from request to active workspace with a cleaner, guided path for purchase, access, and team setup.</p>
              </div>
              <div className="request-access-brandslot" aria-hidden="true">
                <img src={logoDark} alt="" className="request-access-brandlogo" />
              </div>
            </div>

            <div className="request-access-stepper">
              {wizardSteps.map((wizardStep, index) => (
                <button
                  key={wizardStep.id}
                  type="button"
                  className={`request-access-step ${index === currentStepIndex ? "active" : index < currentStepIndex ? "complete" : ""}`}
                  onClick={() => {
                    setStep(wizardStep.id);
                  }}
                  aria-current={index === currentStepIndex ? "step" : undefined}
                >
                  <span className="request-access-step-bubble">{index + 1}</span>
                  <span className="request-access-step-copyline">
                    <strong>{wizardStep.label}</strong>
                    <span>{wizardStep.helper}</span>
                  </span>
                </button>
              ))}
            </div>
          </header>

          <section className="request-access-body">
            {message ? <div className="success-box">{message}</div> : null}
            {loading || !workspaceStatus ? (
              <div className="panel app-loading-panel">
                <strong>Loading access options</strong>
                <span className="muted">Preparing plans, workspace status, and team access.</span>
              </div>
            ) : developerView ? (
              renderDeveloperView()
            ) : (
              <>
                {step === "info" ? renderInfoStep() : null}
                {step === "plan" ? renderPlanStep() : null}
                {step === "payment" ? renderPaymentStep() : null}
                {step === "confirmation" ? renderConfirmationStep() : null}

                <footer className="request-access-footer">
                  <div className="request-access-footer-meta">
                    <span>Workspace: {workspaceStatus.status.replace(/_/g, " ")}</span>
                    <span>Granted users: {grantedUsers.length}</span>
                    <span>Pending users: {pendingUsers.length}</span>
                  </div>
                  <div className="manager-inline-actions">
                    {step !== "info" ? (
                      <button type="button" className="ghost-button button-with-icon" onClick={handleBack}>
                        <span className="button-icon" aria-hidden="true">{"\u2190"}</span>
                        <span className="button-label">Previous</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="primary-button button-with-icon"
                      onClick={handleContinue}
                      disabled={!canProceed() || processingPayment || step === "confirmation"}
                    >
                      <span className="button-label">{processingPayment ? "Processing" : step === "payment" ? "Complete Purchase" : step === "confirmation" ? "Ready" : "Continue"}</span>
                      <span className="button-icon trailing" aria-hidden="true">{processingPayment ? "..." : "\u2192"}</span>
                    </button>
                    {step === "confirmation" ? (
                      <button type="button" className="ghost-button button-with-icon" onClick={() => navigate("/login")}>
                        <span className="button-label">Return to sign in</span>
                        <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
                      </button>
                    ) : null}
                  </div>
                </footer>
              </>
            )}
          </section>
        </section>
      </div>
    </section>
  );
}
