import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { IntakeClaimInput } from "../../../../shared/src";
import { Breadcrumbs } from "../../components/Breadcrumbs";
import { PageIntro } from "../../components/PageIntro";
import { ToastStack, type ToastItem } from "../../components/ToastStack";
import { useDeviceType } from "../../lib/useDeviceType";
import { createClaimFromIntake, polishFileNote } from "../../services/api";
import { getWorkspaceSession, getWorkspaceSessionEventName } from "../../services/session";

const defaultInput: IntakeClaimInput = {
  insuredName: "",
  claimNumber: "",
  policyNumber: "",
  policyInceptionDate: "",
  lossType: "water",
  policyType: "",
  status: "open",
  lossDate: "",
  notificationDate: "",
  assignmentDate: "",
  contactDate: "",
  inspectionDate: "",
  paymentDate: "",
  phone: "",
  email: "",
  address: "",
  limits: { covA: "", covB: "", covC: "", covD: "" },
  description: "",
  concerns: "",
  nextAction: "",
  starred: false,
  underReview: false,
};

const wizardSteps = ["Claim Setup", "Dates & Contacts", "Coverage & Loss", "Review & Generate"];
const INTAKE_DRAFT_STORAGE_KEY = "allin-intake-draft";

const lossTypeSmartDefaults: Record<IntakeClaimInput["lossType"], Partial<IntakeClaimInput>> = {
  water: {
    policyType: "HO-3",
    concerns: "Confirm mitigation status, drying timeline, and any temporary housing concerns.",
    nextAction: "Confirm mitigation scope and schedule estimate review.",
    description: "Interior water damage affecting building materials and personal property.",
  },
  wind: {
    policyType: "HO-5",
    concerns: "Confirm temporary repairs and protect against additional weather exposure.",
    nextAction: "Verify wind-related exterior damage and confirm next contact plan.",
    description: "Wind-related exterior damage involving roofing, gutters, siding, or fencing.",
  },
  hail: {
    policyType: "HO-3",
    concerns: "Confirm matching concerns and soft metal documentation.",
    nextAction: "Review hail impacts and confirm estimate scope with the insured.",
    description: "Hail-related roof, soft metal, screen, and exterior surface damage.",
  },
  other: {
    policyType: "HO-3",
    concerns: "Document the insured's main concern and expected contact cadence.",
    nextAction: "Confirm cause, next contact timing, and inspection needs.",
    description: "Property damage requiring claim setup and early contact planning.",
  },
};

const sampleClaims: IntakeClaimInput[] = [
  {
    insuredName: "Taylor Bennett",
    claimNumber: "CLM-2026-2011",
    policyNumber: "POL-533921",
    policyInceptionDate: "2026-02-25",
    lossType: "water",
    policyType: "HO-3",
    status: "open",
    lossDate: "2026-03-02",
    notificationDate: "2026-03-03",
    assignmentDate: "2026-03-03",
    contactDate: "2026-03-03",
    inspectionDate: "2026-03-04",
    paymentDate: "2026-03-11",
    phone: "(704) 555-1422",
    email: "taylor.bennett@email.com",
    address: "114 Oak View Ln, Raleigh, NC",
    limits: { covA: "$365,000", covB: "$36,500", covC: "$182,500", covD: "$73,000" },
    description: "Second-floor bathroom overflow impacted hallway ceiling and hardwood flooring below.",
    concerns: "Insured is worried about drying delays and temporary living arrangements.",
    nextAction: "Confirm mitigation scope and set estimate review date.",
    starred: true,
    underReview: false,
  },
  {
    insuredName: "Jordan Alvarez",
    claimNumber: "CLM-2026-2075",
    policyNumber: "POL-610204",
    policyInceptionDate: "2026-02-12",
    lossType: "wind",
    policyType: "HO-5",
    status: "pending",
    lossDate: "2026-02-18",
    notificationDate: "2026-02-18",
    assignmentDate: "2026-02-19",
    contactDate: "2026-02-19",
    inspectionDate: "2026-02-21",
    paymentDate: "",
    phone: "(919) 555-8104",
    email: "jalvarez@email.com",
    address: "71 Meadow Ridge Ct, Cary, NC",
    limits: { covA: "$425,000", covB: "$42,500", covC: "$212,500", covD: "$85,000" },
    description: "Wind event damaged roof shingles, gutters, and one section of privacy fencing.",
    concerns: "Insured wants to avoid interior leakage before another storm system arrives.",
    nextAction: "Verify temporary repairs and confirm inspection findings with insured.",
    starred: false,
    underReview: false,
  },
  {
    insuredName: "Casey Monroe",
    claimNumber: "CLM-2026-2148",
    policyNumber: "POL-774199",
    policyInceptionDate: "2026-01-10",
    lossType: "hail",
    policyType: "HO-3",
    status: "open",
    lossDate: "2026-01-27",
    notificationDate: "2026-01-28",
    assignmentDate: "2026-01-28",
    contactDate: "2026-01-29",
    inspectionDate: "2026-01-31",
    paymentDate: "2026-02-08",
    phone: "(336) 555-0098",
    email: "casey.monroe@email.com",
    address: "208 Briarwood Ave, Greensboro, NC",
    limits: { covA: "$310,000", covB: "$31,000", covC: "$155,000", covD: "$62,000" },
    description: "Hail impact reported to roof, soft metal, window screens, and rear deck furniture.",
    concerns: "Insured wants confirmation that matching issues were documented.",
    nextAction: "Review estimate for soft metals and communicate any supplement path.",
    starred: true,
    underReview: false,
  },
];

function formatCoverageCurrency(value: string) {
  const cleaned = value.replace(/[^0-9.]/g, "");
  if (!cleaned) return "";

  const [wholePart = "", decimalPart = ""] = cleaned.split(".");
  const normalizedWhole = wholePart.replace(/^0+(?=\d)/, "") || "0";
  const normalized = `${normalizedWhole}.${decimalPart.slice(0, 2).padEnd(2, "0")}`;
  const amount = Number(normalized);

  if (Number.isNaN(amount)) return "";

  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function validateFinalSubmission(form: IntakeClaimInput) {
  const errors: string[] = [];
  if (!form.insuredName.trim()) errors.push("Insured name is required before creating a claim.");
  if (!form.claimNumber.trim()) errors.push("Claim number is required before creating a claim.");
  if (!form.lossDate.trim()) errors.push("Loss date is required before creating a claim.");
  if (!form.phone.trim() && !form.email.trim()) errors.push("Add at least one contact method before creating a claim.");
  if (form.email && !form.email.includes("@")) errors.push("Enter a valid email address.");
  if (form.paymentDate && form.inspectionDate && form.paymentDate < form.inspectionDate) {
    errors.push("Payment date cannot be earlier than the inspection date.");
  }
  return errors;
}

function sanitizePaymentDate(inspectionDate: string, paymentDate: string) {
  if (!paymentDate) return paymentDate;
  if (!inspectionDate) return paymentDate;
  return paymentDate < inspectionDate ? inspectionDate : paymentDate;
}

function StarClaimToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      className={`intake-star-toggle ${checked ? "active" : ""}`}
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
    >
      <span className="intake-star-toggle-icon" aria-hidden="true">{checked ? "★" : "☆"}</span>
      <span className="intake-star-toggle-copy">
        <strong>Star this claim</strong>
        <span>{checked ? "This file will show up in starred claim views for faster follow-up." : "Mark this as a priority file for quicker return access."}</span>
      </span>
      <span className={`intake-star-toggle-pill ${checked ? "active" : ""}`}>{checked ? "Starred" : "Optional"}</span>
    </button>
  );
}

export function IntakePage() {
  const deviceType = useDeviceType();
  const navigate = useNavigate();
  const initialSession = getWorkspaceSession();
  const storedDraft = typeof window !== "undefined" ? window.localStorage.getItem(`${INTAKE_DRAFT_STORAGE_KEY}-${initialSession.userId}`) : null;
  const [stepIndex, setStepIndex] = useState(0);
  const [form, setForm] = useState<IntakeClaimInput>(() => (storedDraft ? { ...defaultInput, ...JSON.parse(storedDraft) } : defaultInput));
  const [errors, setErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [polishedIcr, setPolishedIcr] = useState("");
  const [sessionDisplayName, setSessionDisplayName] = useState(initialSession.displayName);
  const [workspaceRole, setWorkspaceRole] = useState(initialSession.role);
  const [lastSavedAt, setLastSavedAt] = useState<string>(storedDraft ? "Recovered draft" : "");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  function pushToast(toast: Omit<ToastItem, "id">) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((current) => [...current, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((entry) => entry.id !== id));
    }, 3000);
  }

  useEffect(() => {
    const eventName = getWorkspaceSessionEventName();
    const syncSession = () => {
      const session = getWorkspaceSession();
      setSessionDisplayName(session.displayName);
      setWorkspaceRole(session.role);
    };
    window.addEventListener(eventName, syncSession);
    return () => window.removeEventListener(eventName, syncSession);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      window.localStorage.setItem(`${INTAKE_DRAFT_STORAGE_KEY}-${initialSession.userId}`, JSON.stringify(form));
      setLastSavedAt(`Saved ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [form, initialSession.userId]);

  const icrPreview = useMemo(
    () =>
      [
        "ICR NOTE",
        `Insured: ${form.insuredName || "[insured]"}`,
        `Claim: ${form.claimNumber || "[claim number]"} | Policy: ${form.policyNumber || "[policy number]"}`,
        `Policy inception date: ${form.policyInceptionDate || "[policy inception date]"}`,
        `Loss type: ${form.lossType.toUpperCase()} | Loss date: ${form.lossDate || "[loss date]"}`,
        `Reported on ${form.notificationDate || "[notification date]"} and assigned ${form.assignmentDate || "[assignment date]"}.`,
        `Contact information: ${form.phone || "[phone]"} | ${form.email || "[email]"}.`,
        `Address: ${form.address || "[address]"}.`,
        `Coverage: A ${form.limits.covA || "-"} | B ${form.limits.covB || "-"} | C ${form.limits.covC || "-"} | D ${form.limits.covD || "-"}.`,
        `Initial concerns: ${form.concerns || "[concerns]"}.`,
        `Claim summary: ${form.description || "[description]"}.`,
        `Next action: ${form.nextAction || "[next action]"}.`,
      ].join("\n"),
    [form],
  );

  function updateField<K extends keyof IntakeClaimInput>(key: K, value: IntakeClaimInput[K]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "inspectionDate" && typeof value === "string") {
        next.paymentDate = sanitizePaymentDate(value, current.paymentDate);
      }
      if (key === "paymentDate" && typeof value === "string") {
        next.paymentDate = sanitizePaymentDate(current.inspectionDate, value);
      }
      return next;
    });
  }

  function updateLimit(key: keyof IntakeClaimInput["limits"], value: string) {
    setForm((current) => ({ ...current, limits: { ...current.limits, [key]: formatCoverageCurrency(value) } }));
  }

  function autoFillEmptyFields() {
    const sample = sampleClaims[Math.floor(Math.random() * sampleClaims.length)];
    setForm((current) => {
      const inspectionDate = current.inspectionDate || sample.inspectionDate;
      const paymentDate = sanitizePaymentDate(inspectionDate, current.paymentDate || sample.paymentDate);
      return {
        ...current,
        insuredName: current.insuredName || sample.insuredName,
        claimNumber: current.claimNumber || sample.claimNumber,
        policyNumber: current.policyNumber || sample.policyNumber,
        policyInceptionDate: current.policyInceptionDate || sample.policyInceptionDate,
        lossType: current.lossType || sample.lossType,
        policyType: current.policyType || sample.policyType,
        status: current.status || sample.status,
        lossDate: current.lossDate || sample.lossDate,
        notificationDate: current.notificationDate || sample.notificationDate,
        assignmentDate: current.assignmentDate || sample.assignmentDate,
        contactDate: current.contactDate || sample.contactDate,
        inspectionDate,
        paymentDate,
        phone: current.phone || sample.phone,
        email: current.email || sample.email,
        address: current.address || sample.address,
        limits: {
          covA: current.limits.covA || formatCoverageCurrency(sample.limits.covA),
          covB: current.limits.covB || formatCoverageCurrency(sample.limits.covB),
          covC: current.limits.covC || formatCoverageCurrency(sample.limits.covC),
          covD: current.limits.covD || formatCoverageCurrency(sample.limits.covD),
        },
        description: current.description || sample.description,
        concerns: current.concerns || sample.concerns,
        nextAction: current.nextAction || sample.nextAction,
        starred: current.starred || sample.starred,
      };
    });
  }

  function applyLossTypeDefaults() {
    const defaults = lossTypeSmartDefaults[form.lossType];
    setForm((current) => ({
      ...current,
      policyType: current.policyType || defaults.policyType || "",
      concerns: current.concerns || defaults.concerns || "",
      nextAction: current.nextAction || defaults.nextAction || "",
      description: current.description || defaults.description || "",
    }));
    pushToast({ title: "Smart defaults applied", body: `Suggested ${form.lossType} claim values were added where fields were empty.`, tone: "success" });
  }

  async function handleSubmit() {
    const nextErrors = validateFinalSubmission(form);
    setErrors(nextErrors);
    if (nextErrors.length > 0) return;

    setIsSubmitting(true);
    const claim = await createClaimFromIntake(form);
    window.localStorage.removeItem(`${INTAKE_DRAFT_STORAGE_KEY}-${initialSession.userId}`);
    setIsSubmitting(false);
    navigate(`/claims?claimId=${claim.id}`);
  }

  const progressPercent = Math.round(((stepIndex + 1) / wizardSteps.length) * 100);
  const nextStepLabel = wizardSteps[Math.min(wizardSteps.length - 1, stepIndex + 1)];

  if (deviceType === "phone") {
    return (
      <section className="page page-grid intake-mobile-page">
        <div className="intake-mobile-shell">
          <div className="intake-mobile-header">
            <div className="intake-mobile-header-copy">
              <span>Claim Intake</span>
              <strong>{wizardSteps[stepIndex]}</strong>
              <div className="intake-mobile-meta">
                <span>{`Step ${stepIndex + 1} of ${wizardSteps.length}`}</span>
                {lastSavedAt ? (
                  <>
                    <span aria-hidden="true">•</span>
                    <span>{lastSavedAt}</span>
                  </>
                ) : null}
              </div>
            </div>
            <button type="button" className="ghost-button intake-mobile-smart-button" onClick={autoFillEmptyFields}>
              Auto Fill
            </button>
          </div>

          <div className="intake-mobile-progress">
            <div className="intake-mobile-progress-track">
              <span className="intake-mobile-progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>
            <span>{`${progressPercent}% complete`}</span>
          </div>

          <div className="intake-mobile-step-list">
            {wizardSteps.map((label, index) => (
              <button
                key={label}
                type="button"
                className={`intake-mobile-step-pill ${index === stepIndex ? "active" : index < stepIndex ? "done" : ""}`}
                onClick={() => setStepIndex(index)}
              >
                <span>{index + 1}</span>
                <strong>{label}</strong>
              </button>
            ))}
          </div>

          <div className="intake-mobile-card">
            <div className="intake-mobile-card-head">
              <strong>{wizardSteps[stepIndex]}</strong>
              <span>{workspaceRole === "manager" ? "Preview mode" : "Field-ready input"}</span>
            </div>

            {stepIndex === 0 ? (
              <div className="intake-mobile-form">
                <label>Insured name<input value={form.insuredName} onChange={(event) => updateField("insuredName", event.target.value)} /></label>
                <label>Claim number<input value={form.claimNumber} onChange={(event) => updateField("claimNumber", event.target.value)} /></label>
                <label>Policy number<input value={form.policyNumber} onChange={(event) => updateField("policyNumber", event.target.value)} /></label>
                <label>Policy inception date<input type="date" value={form.policyInceptionDate} onChange={(event) => updateField("policyInceptionDate", event.target.value)} /></label>
                <label>Policy type<input value={form.policyType} onChange={(event) => updateField("policyType", event.target.value)} /></label>
                <label>
                  Loss type
                  <select value={form.lossType} onChange={(event) => updateField("lossType", event.target.value as IntakeClaimInput["lossType"])}>
                    <option value="water">Water</option>
                    <option value="wind">Wind</option>
                    <option value="hail">Hail</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label>
                  Initial status
                  <select value={form.status} onChange={(event) => updateField("status", event.target.value as IntakeClaimInput["status"])}>
                    <option value="open">Open</option>
                    <option value="pending">Pending</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>
                <StarClaimToggle checked={form.starred} onChange={(checked) => updateField("starred", checked)} />
              </div>
            ) : null}

            {stepIndex === 1 ? (
              <div className="intake-mobile-form">
                <label>Loss date<input type="date" value={form.lossDate} onChange={(event) => updateField("lossDate", event.target.value)} /></label>
                <label>Notification date<input type="date" value={form.notificationDate} onChange={(event) => updateField("notificationDate", event.target.value)} /></label>
                <label>Assignment date<input type="date" value={form.assignmentDate} onChange={(event) => updateField("assignmentDate", event.target.value)} /></label>
                <label>Contact date<input type="date" value={form.contactDate} onChange={(event) => updateField("contactDate", event.target.value)} /></label>
                <label>Inspection date<input type="date" value={form.inspectionDate} onChange={(event) => updateField("inspectionDate", event.target.value)} /></label>
                <label>Payment date<input type="date" value={form.paymentDate} onChange={(event) => updateField("paymentDate", event.target.value)} /></label>
                <label>Phone<input value={form.phone} onChange={(event) => updateField("phone", event.target.value)} /></label>
                <label>Email<input value={form.email} onChange={(event) => updateField("email", event.target.value)} /></label>
                <label>Address<input value={form.address} onChange={(event) => updateField("address", event.target.value)} /></label>
              </div>
            ) : null}

            {stepIndex === 2 ? (
              <div className="intake-mobile-form">
                <label>Coverage A<input value={form.limits.covA} onChange={(event) => updateLimit("covA", event.target.value)} /></label>
                <label>Coverage B<input value={form.limits.covB} onChange={(event) => updateLimit("covB", event.target.value)} /></label>
                <label>Coverage C<input value={form.limits.covC} onChange={(event) => updateLimit("covC", event.target.value)} /></label>
                <label>Coverage D<input value={form.limits.covD} onChange={(event) => updateLimit("covD", event.target.value)} /></label>
                <label>Loss description<textarea rows={4} value={form.description} onChange={(event) => updateField("description", event.target.value)} /></label>
                <label>Concerns and expectations<textarea rows={4} value={form.concerns} onChange={(event) => updateField("concerns", event.target.value)} /></label>
                <label>Next action<input value={form.nextAction} onChange={(event) => updateField("nextAction", event.target.value)} /></label>
              </div>
            ) : null}

            {stepIndex === 3 ? (
              <div className="intake-mobile-review">
                <div className="intake-mobile-summary-block">
                  <span>Claim</span>
                  <strong>{form.claimNumber || "Pending"} • {form.insuredName || "Pending insured"}</strong>
                </div>
                <div className="intake-mobile-summary-block">
                  <span>Address</span>
                  <strong>{form.address || "Pending address"}</strong>
                </div>
                <div className="intake-mobile-summary-block">
                  <span>Loss summary</span>
                  <strong>{form.description || "Pending loss description"}</strong>
                </div>
                <div className="intake-mobile-summary-block">
                  <span>Next action</span>
                  <strong>{form.nextAction || "Pending next action"}</strong>
                </div>
                <div className="card">
                  <strong>ICR Note Preview</strong>
                  <pre className="note-preview">{icrPreview}</pre>
                  <div className="note-actions">
                    <button type="button" className="ghost-button" onClick={() => navigator.clipboard?.writeText(icrPreview)}>Copy ICR Note</button>
                    <button type="button" className="ghost-button" onClick={() => void polishFileNote(icrPreview).then(setPolishedIcr)}>AI Polish ICR Note</button>
                  </div>
                  {polishedIcr ? <pre className="note-preview">{polishedIcr}</pre> : null}
                </div>
              </div>
            ) : null}

            {errors.length > 0 ? <div className="error-box">{errors.map((error) => <div key={error}>{error}</div>)}</div> : null}
          </div>

          <div className="intake-mobile-quick-tools">
            <button type="button" className="ghost-button" onClick={applyLossTypeDefaults}>
              Apply smart defaults
            </button>
          </div>
        </div>

        <div className="intake-mobile-footer">
          <button type="button" className="ghost-button intake-mobile-footer-button" disabled={stepIndex === 0} onClick={() => setStepIndex((current) => Math.max(0, current - 1))}>
            Previous
          </button>
          {stepIndex < wizardSteps.length - 1 ? (
            <button type="button" className="primary-button intake-mobile-footer-button" onClick={() => setStepIndex((current) => Math.min(wizardSteps.length - 1, current + 1))}>
              {`Next: ${nextStepLabel}`}
            </button>
          ) : (
            <button type="button" className="primary-button intake-mobile-footer-button" disabled={isSubmitting} onClick={() => void handleSubmit()}>
              {isSubmitting ? "Creating Claim..." : "Create Claim"}
            </button>
          )}
        </div>

        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((current) => current.filter((entry) => entry.id !== id))} />
      </section>
    );
  }

  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Intake Module"
        title="Intake Form"
        description="Capture the loss fast, structure the file, and leave intake with a usable field sheet."
      />
      <Breadcrumbs
        items={[
          { label: "Dashboard" },
          { label: "Intake", current: true },
        ]}
      />
      <div className="panel intake-assignment-banner">
        <strong>{workspaceRole === "manager" ? "Manager intake preview" : `Claim will be assigned to ${sessionDisplayName}`}</strong>
        <div className="muted" style={{ marginTop: 6 }}>
          {workspaceRole === "manager"
            ? "Managers can preview intake here, but claims created from this form are intended for adjuster-side workflow."
            : "Everything created from this intake form stays on this adjuster workspace so desk-specific dashboards and claim lists remain accurate."}
        </div>
      </div>
      <div className="wizard-shell">
        <div className="panel wizard-nav">
          <h3 style={{ marginTop: 0 }}>Wizard Steps</h3>
          <div className="list">
            {wizardSteps.map((label, index) => (
              <button key={label} type="button" className={`step-pill step-pill-button ${index === stepIndex ? "active" : ""}`} onClick={() => setStepIndex(index)}>
                <span>{index + 1}</span>
                <div>
                  <strong>{label}</strong>
                  <div className="muted">{index < stepIndex ? "Completed" : index === stepIndex ? "Current" : "Available"}</div>
                </div>
              </button>
            ))}
          </div>
          <div className="claims-browser-utility" style={{ margin: "12px 0 0" }}>
            <span className="claims-browser-utility-chip">{form.lossType.toUpperCase()}</span>
            {lastSavedAt ? <span className="claims-browser-utility-chip">{lastSavedAt}</span> : null}
          </div>
          <button type="button" className="ghost-button" onClick={applyLossTypeDefaults}>
            Apply smart defaults
          </button>
          <button type="button" className="primary-button" onClick={autoFillEmptyFields}>
            Auto-Fill Empty Fields
          </button>
        </div>
        <div className="page-grid">
          <div className="panel">
            <div className="wizard-header">
              <h3 style={{ margin: 0 }}>{wizardSteps[stepIndex]}</h3>
              <div className="muted">Grouped FNOL data entry with lighter friction between steps.</div>
            </div>

            {stepIndex === 0 ? (
              <div className="form-grid">
                <label>Insured name<input value={form.insuredName} onChange={(event) => updateField("insuredName", event.target.value)} /></label>
                <label>Claim number<input value={form.claimNumber} onChange={(event) => updateField("claimNumber", event.target.value)} /></label>
                <label>Policy number<input value={form.policyNumber} onChange={(event) => updateField("policyNumber", event.target.value)} /></label>
                <label>Policy inception date<input type="date" value={form.policyInceptionDate} onChange={(event) => updateField("policyInceptionDate", event.target.value)} /></label>
                <label>Policy type<input value={form.policyType} onChange={(event) => updateField("policyType", event.target.value)} /></label>
                <label>
                  Loss type
                  <select value={form.lossType} onChange={(event) => updateField("lossType", event.target.value as IntakeClaimInput["lossType"])}>
                    <option value="water">Water</option>
                    <option value="wind">Wind</option>
                    <option value="hail">Hail</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label>
                  Initial status
                  <select value={form.status} onChange={(event) => updateField("status", event.target.value as IntakeClaimInput["status"])}>
                    <option value="open">Open</option>
                    <option value="pending">Pending</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>
                <div className="full-span">
                  <StarClaimToggle checked={form.starred} onChange={(checked) => updateField("starred", checked)} />
                </div>
              </div>
            ) : null}

            {stepIndex === 1 ? (
              <div className="form-grid">
                <label>Loss date<input type="date" value={form.lossDate} onChange={(event) => updateField("lossDate", event.target.value)} /></label>
                <label>Notification date<input type="date" value={form.notificationDate} onChange={(event) => updateField("notificationDate", event.target.value)} /></label>
                <label>Assignment date<input type="date" value={form.assignmentDate} onChange={(event) => updateField("assignmentDate", event.target.value)} /></label>
                <label>Contact date<input type="date" value={form.contactDate} onChange={(event) => updateField("contactDate", event.target.value)} /></label>
                <label>Inspection date<input type="date" value={form.inspectionDate} onChange={(event) => updateField("inspectionDate", event.target.value)} /></label>
                <label>Payment date<input type="date" value={form.paymentDate} onChange={(event) => updateField("paymentDate", event.target.value)} /></label>
                <label>Phone<input value={form.phone} onChange={(event) => updateField("phone", event.target.value)} /></label>
                <label>Email<input value={form.email} onChange={(event) => updateField("email", event.target.value)} /></label>
                <label className="full-span">Address<input value={form.address} onChange={(event) => updateField("address", event.target.value)} /></label>
              </div>
            ) : null}

            {stepIndex === 2 ? (
              <div className="form-grid">
                <label>Coverage A<input value={form.limits.covA} onChange={(event) => updateLimit("covA", event.target.value)} /></label>
                <label>Coverage B<input value={form.limits.covB} onChange={(event) => updateLimit("covB", event.target.value)} /></label>
                <label>Coverage C<input value={form.limits.covC} onChange={(event) => updateLimit("covC", event.target.value)} /></label>
                <label>Coverage D<input value={form.limits.covD} onChange={(event) => updateLimit("covD", event.target.value)} /></label>
                <label className="full-span">Loss description<textarea rows={4} value={form.description} onChange={(event) => updateField("description", event.target.value)} /></label>
                <label className="full-span">Concerns and expectations<textarea rows={4} value={form.concerns} onChange={(event) => updateField("concerns", event.target.value)} /></label>
                <label className="full-span">Next action<input value={form.nextAction} onChange={(event) => updateField("nextAction", event.target.value)} /></label>
              </div>
            ) : null}

            {stepIndex === 3 ? (
              <div className="page-grid">
                <div className="print-sheet printable-field-sheet">
                  <div className="sheet-header">
                    <div>
                      <strong>Field Notes Quick Reference</strong>
                      <div className="muted" style={{ marginTop: 4 }}>Top-loaded for field use with open space below for handwritten notes.</div>
                    </div>
                    <button type="button" className="ghost-button" onClick={() => window.print()}>
                      Print field sheet
                    </button>
                  </div>
                  <div className="field-sheet-top">
                    <div className="field-sheet-identity">
                      <div className="field-inline-row">
                        <span>Insured</span>
                        <strong>{form.insuredName || "Pending"}</strong>
                      </div>
                      <div className="field-inline-row three-up">
                        <div><span>Claim #</span><strong>{form.claimNumber || "Pending"}</strong></div>
                        <div><span>Loss Type</span><strong>{form.lossType.toUpperCase()}</strong></div>
                        <div><span>Policy Type</span><strong>{form.policyType || "Pending"}</strong></div>
                      </div>
                      <div className="field-inline-row">
                        <span>Main Contact</span>
                        <strong>{form.phone || "Pending"}{form.email ? ` | ${form.email}` : ""}</strong>
                      </div>
                      <div className="field-inline-row">
                        <span>Address</span>
                        <strong>{form.address || "Pending"}</strong>
                      </div>
                    </div>

                    <div className="field-sheet-grid compact-grid">
                      <div className="sheet-row compact"><span>DOL</span><strong>{form.lossDate || "Pending"}</strong></div>
                      <div className="sheet-row compact"><span>NOL</span><strong>{form.notificationDate || "Pending"}</strong></div>
                      <div className="sheet-row compact"><span>Assignment</span><strong>{form.assignmentDate || "Pending"}</strong></div>
                      <div className="sheet-row compact"><span>Policy Inception</span><strong>{form.policyInceptionDate || "Pending"}</strong></div>
                    </div>

                    <div className="field-sheet-grid compact-grid">
                      <div className="field-sheet-block field-sheet-tight">
                        <span>ISO / Type Notes</span>
                        <strong>{form.description || "Pending loss summary"}</strong>
                      </div>
                      <div className="field-sheet-block field-sheet-tight">
                        <span>Type / Contact Notes</span>
                        <strong>{form.concerns || "Pending concern summary"}</strong>
                      </div>
                    </div>

                    <div className="field-sheet-limits">
                      <strong>Limits</strong>
                      <div className="limits-inline-grid">
                        <div><span>A</span><strong>{form.limits.covA || "-"}</strong></div>
                        <div><span>B</span><strong>{form.limits.covB || "-"}</strong></div>
                        <div><span>C</span><strong>{form.limits.covC || "-"}</strong></div>
                        <div><span>D</span><strong>{form.limits.covD || "-"}</strong></div>
                      </div>
                    </div>

                    <div className="field-sheet-grid compact-grid">
                      <div className="field-sheet-block field-sheet-tight">
                        <span>Type Checklist</span>
                        <strong>{form.nextAction || "Pending next action"}</strong>
                      </div>
                      <div className="field-sheet-block field-sheet-tight">
                        <span>Contact Notes</span>
                        <strong>{form.phone || "Pending"} | {form.email || "Pending"}</strong>
                      </div>
                    </div>
                  </div>
                  <div className="field-notes-open-space">
                    <div className="field-notes-heading">Field Notes</div>
                    <div className="field-notes-lines">
                      {Array.from({ length: 10 }).map((_, index) => <span key={`line-${index}`} />)}
                    </div>
                  </div>
                </div>
                <div className="card">
                  <strong>ICR Note Preview</strong>
                  <pre className="note-preview">{icrPreview}</pre>
                  <div className="note-actions">
                    <button type="button" className="ghost-button" onClick={() => navigator.clipboard?.writeText(icrPreview)}>Copy ICR Note</button>
                    <button type="button" className="ghost-button" onClick={() => void polishFileNote(icrPreview).then(setPolishedIcr)}>AI Polish ICR Note</button>
                  </div>
                  {polishedIcr ? <pre className="note-preview">{polishedIcr}</pre> : null}
                </div>
              </div>
            ) : null}

            {errors.length > 0 ? <div className="error-box">{errors.map((error) => <div key={error}>{error}</div>)}</div> : null}

            <div className="wizard-actions">
              <button type="button" className="ghost-button" disabled={stepIndex === 0} onClick={() => setStepIndex((current) => Math.max(0, current - 1))}>Previous</button>
              {stepIndex < wizardSteps.length - 1 ? (
                <button type="button" className="primary-button" onClick={() => setStepIndex((current) => Math.min(wizardSteps.length - 1, current + 1))}>Next</button>
              ) : (
                <button type="button" className="primary-button" disabled={isSubmitting} onClick={() => void handleSubmit()}>
                  {isSubmitting ? "Creating Claim..." : "Create Claim And Open Workspace"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((current) => current.filter((entry) => entry.id !== id))} />
    </section>
  );
}
