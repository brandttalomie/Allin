import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ClaimRecord, ManagerHint } from "../../../../shared/src";
import { PageIntro } from "../../components/PageIntro";
import { ChecklistCustomizationWizard } from "../customization/ChecklistCustomizationWizard";
import { computeClaimProgress, evaluateClaimFlag } from "../../lib/metrics";
import { getWorkspaceSession, getWorkspaceSessionEventName } from "../../services/session";
import {
  addActionItem,
  addPinnedNote,
  createBlankClaim,
  deleteActionItem,
  deleteClaim,
  deletePinnedNote,
  emptyDeletedClaims,
  getClaims,
  getDeletedClaims,
  getGeneratedNote,
  getManagerHints,
  getStoredClaims,
  markClaimContacted,
  markClaimInspectionCompleted,
  markClaimPaymentMade,
  permanentlyDeleteStoredClaim,
  polishFileNote,
  restoreStoredClaim,
  SANDBOX_DATA_RESET_EVENT,
  toggleActionItem,
  toggleChecklistItem,
  toggleClaimStar,
  toggleClaimUnderReview,
  updateClaimStatus,
  updateStepNotes,
} from "../../services/api";

type ClaimRailMode = "open" | "stored" | "deleted";
type ClaimWorkspaceTab = "workflow" | "customization";

function getProgressTone(value: number) {
  if (value >= 100) return "var(--success)";
  if (value >= 50) return "var(--warning)";
  return "var(--danger)";
}

export function ClaimsPage() {
  const [searchParams] = useSearchParams();
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [storedClaims, setStoredClaims] = useState<ClaimRecord[]>([]);
  const [deletedClaims, setDeletedClaims] = useState<ClaimRecord[]>([]);
  const [managerHints, setManagerHints] = useState<ManagerHint[]>([]);
  const [activeClaimId, setActiveClaimId] = useState<string>("");
  const [railMode, setRailMode] = useState<ClaimRailMode>("open");
  const [summaryCollapsed, setSummaryCollapsed] = useState(false);
  const [generatedNote, setGeneratedNote] = useState("");
  const [polishedNote, setPolishedNote] = useState("");
  const [pinnedDraft, setPinnedDraft] = useState("");
  const [actionDraft, setActionDraft] = useState("");
  const [actionDueDate, setActionDueDate] = useState("");
  const [workspaceTab, setWorkspaceTab] = useState<ClaimWorkspaceTab>("workflow");
  const [workspaceRole, setWorkspaceRole] = useState<"adjuster" | "manager">(getWorkspaceSession().role);
  const [pinnedCollapsed, setPinnedCollapsed] = useState(false);
  const [actionPlanCollapsed, setActionPlanCollapsed] = useState(false);
  const [browserQuery, setBrowserQuery] = useState("");
  const [browserFilter, setBrowserFilter] = useState<"all" | "starred" | "watch">("all");
  const [browserCollapsed, setBrowserCollapsed] = useState(false);

  async function refreshClaims(nextActiveClaimId?: string) {
    const active = await getClaims();
    const stored = await getStoredClaims();
    const deleted = await getDeletedClaims();
    setClaims(active);
    setStoredClaims(stored);
    setDeletedClaims(deleted);
    setActiveClaimId(nextActiveClaimId ?? searchParams.get("claimId") ?? active[0]?.id ?? "");
  }

  useEffect(() => {
    void refreshClaims();
    void getManagerHints().then(setManagerHints);
    const handleReset = () => {
      void refreshClaims();
      void getManagerHints().then(setManagerHints);
    };
    window.addEventListener(SANDBOX_DATA_RESET_EVENT, handleReset);
    return () => window.removeEventListener(SANDBOX_DATA_RESET_EVENT, handleReset);
  }, [searchParams]);

  useEffect(() => {
    const eventName = getWorkspaceSessionEventName();
    const syncRole = () => setWorkspaceRole(getWorkspaceSession().role);
    window.addEventListener(eventName, syncRole);
    return () => window.removeEventListener(eventName, syncRole);
  }, []);

  useEffect(() => {
    if (workspaceRole === "manager" && workspaceTab === "customization") {
      setWorkspaceTab("workflow");
    }
  }, [workspaceRole, workspaceTab]);

  const activeClaim = claims.find((claim) => claim.id === activeClaimId) ?? null;
  const openClaims = useMemo(() => claims.filter((claim) => claim.status !== "closed"), [claims]);
  const isManagerWorkspace = workspaceRole === "manager";

  useEffect(() => {
    if (!activeClaim) {
      setGeneratedNote("");
      setPolishedNote("");
      return;
    }
  }, [activeClaim]);

  async function applyUpdatedClaim(updated: ClaimRecord | null) {
    if (!updated) return;
    await refreshClaims(updated.deletedAt ? undefined : updated.id);
  }

  function getStepHint(stepKey: string) {
    return managerHints.find((hint) => hint.stepKey === stepKey && hint.lossType === activeClaim?.lossType)?.body ?? "";
  }

  async function handleStatusChange(status: ClaimRecord["status"]) {
    if (!activeClaim) return;
    if (status === "closed") {
      const firstPass = window.confirm("Are you sure you want to close this claim?");
      if (!firstPass) return;
      const secondPass = window.confirm("Closing a claim moves it into stored claims. Continue?");
      if (!secondPass) return;
    }
    await applyUpdatedClaim(await updateClaimStatus(activeClaim.id, status));
  }

  async function handleDeleteClaim() {
    if (!activeClaim) return;
    if (!window.confirm("Delete this claim from active inventory?")) return;
    if (!window.confirm("Are you sure you want to move this claim to deleted claims?")) return;
    await applyUpdatedClaim(await deleteClaim(activeClaim.id));
    setRailMode("deleted");
  }

  async function handleRestoreStoredClaim(claimId: string) {
    await applyUpdatedClaim(await restoreStoredClaim(claimId));
    setRailMode("open");
  }

  async function handleDeleteStoredClaim(claimId: string) {
    if (!window.confirm("Permanently delete this claim from the deleted claims bin?")) return;
    await permanentlyDeleteStoredClaim(claimId);
    await refreshClaims();
  }

  async function handleEmptyDeletedClaims() {
    if (!window.confirm("Empty the deleted claims bin? This permanently removes all deleted claims.")) return;
    await emptyDeletedClaims();
    await refreshClaims();
  }

  async function handleToggleItem(stepKey: string, itemKey: string) {
    if (!activeClaim) return;
    await applyUpdatedClaim(await toggleChecklistItem(activeClaim.id, stepKey, itemKey));
  }

  async function handleAddPinnedNote() {
    if (!activeClaim || !pinnedDraft.trim()) return;
    await applyUpdatedClaim(await addPinnedNote(activeClaim.id, pinnedDraft));
    setPinnedDraft("");
  }

  async function handleDeletePinned(noteId: string) {
    if (!activeClaim) return;
    if (!window.confirm("Delete this pinned note?")) return;
    if (!window.confirm("Are you sure you want to permanently delete this pinned note?")) return;
    await applyUpdatedClaim(await deletePinnedNote(activeClaim.id, noteId));
  }

  async function handleAddActionItem() {
    if (!activeClaim || !actionDraft.trim()) return;
    await applyUpdatedClaim(await addActionItem(activeClaim.id, actionDraft, actionDueDate));
    setActionDraft("");
    setActionDueDate("");
  }

  async function handleDeleteAction(actionId: string) {
    if (!activeClaim) return;
    if (!window.confirm("Delete this action plan item?")) return;
    await applyUpdatedClaim(await deleteActionItem(activeClaim.id, actionId));
  }

  async function handleToggleAction(actionId: string) {
    if (!activeClaim) return;
    await applyUpdatedClaim(await toggleActionItem(activeClaim.id, actionId));
  }

  async function handleCreateBlankClaim() {
    const claim = await createBlankClaim();
    await refreshClaims(claim.id);
    setRailMode("open");
  }

  async function handleToggleStar() {
    if (!activeClaim) return;
    await applyUpdatedClaim(await toggleClaimStar(activeClaim.id));
  }

  async function handleToggleUnderReview() {
    if (!activeClaim) return;
    await applyUpdatedClaim(await toggleClaimUnderReview(activeClaim.id));
  }

  async function handleMarkInspectionCompleted() {
    if (!activeClaim) return;
    await applyUpdatedClaim(await markClaimInspectionCompleted(activeClaim.id));
  }

  async function handleMarkContacted() {
    if (!activeClaim) return;
    await applyUpdatedClaim(await markClaimContacted(activeClaim.id));
  }

  async function handleMarkPaymentMade() {
    if (!activeClaim) return;
    await applyUpdatedClaim(await markClaimPaymentMade(activeClaim.id));
  }

  async function handleStepNotesChange(stepKey: string, notes: string) {
    if (!activeClaim) return;
    await applyUpdatedClaim(await updateStepNotes(activeClaim.id, stepKey as never, notes));
  }

  async function handleGenerateNote() {
    if (!activeClaim) return;
    setPolishedNote("");
    setGeneratedNote(await getGeneratedNote(activeClaim.id));
  }

  const railClaimsSource = railMode === "open" ? claims : railMode === "stored" ? storedClaims : deletedClaims;
  const railClaims = railClaimsSource.filter((claim) => {
    const matchesQuery = browserQuery.trim()
      ? `${claim.insuredName} ${claim.claimNumber} ${claim.lossType}`.toLowerCase().includes(browserQuery.trim().toLowerCase())
      : true;
    const matchesFilter =
      browserFilter === "all"
        ? true
        : browserFilter === "starred"
          ? claim.starred
          : computeClaimProgress(claim) < 50 || claim.status === "pending";
    return matchesQuery && matchesFilter;
  });
  const visibleActionItems = activeClaim?.actionItems.filter((item) => !actionPlanCollapsed || !item.completed) ?? [];
  const visiblePinnedNotes = activeClaim?.pinnedNotes ?? [];

  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Claims Module"
        title="Claim Workspace"
        description="Use the left-side workflow browser to switch between active claims, closed claims, and the deleted claims bin."
      />
      <div className={`claims-layout ${browserCollapsed ? "claims-layout-collapsed" : ""}`}>
        <div className={`panel left-rail ${browserCollapsed ? "left-rail-collapsed" : ""}`}>
          <div className="claims-browser-header">
            <div>
              <h3 style={{ margin: 0 }}>Claims Browser</h3>
              <div className="muted" style={{ marginTop: 6 }}>
                Browse active files, closed files, and deleted inventory without leaving the workspace.
              </div>
            </div>
            <div className="claims-browser-header-actions">
              <div className="claims-browser-count">
                {railMode === "open" ? `${openClaims.length} active` : railMode === "stored" ? `${storedClaims.length} closed` : `${deletedClaims.length} deleted`}
              </div>
              <button type="button" className="ghost-button claims-browser-collapse-button" onClick={() => setBrowserCollapsed((current) => !current)}>
                {browserCollapsed ? "Open browser" : "Minimize"}
              </button>
            </div>
          </div>

          {!browserCollapsed ? (
            <>
              <div className="claims-browser-modes">
                <button type="button" className={`claims-mode-button ${railMode === "open" ? "active" : ""}`} onClick={() => setRailMode("open")}>
                  <strong>Open Claims</strong>
                  <span>{openClaims.length} ready to work</span>
                </button>
                <button type="button" className={`claims-mode-button ${railMode === "stored" ? "active" : ""}`} onClick={() => setRailMode("stored")}>
                  <strong>Closed Claims</strong>
                  <span>{storedClaims.length} closed files</span>
                </button>
                <button type="button" className={`claims-mode-button ${railMode === "deleted" ? "active" : ""}`} onClick={() => setRailMode("deleted")}>
                  <strong>Deleted Claims</strong>
                  <span>{deletedClaims.length} in the bin</span>
                </button>
              </div>

              <div className="action-strip claims-browser-actions" style={{ marginTop: 14 }}>
                <button type="button" className="primary-button" onClick={() => void handleCreateBlankClaim()}>New Claim</button>
                {railMode === "deleted" ? (
                  <button type="button" className="ghost-button" onClick={() => void handleEmptyDeletedClaims()}>
                    Empty Bin
                  </button>
                ) : null}
              </div>

              <div className="claims-browser-tools">
                <input
                  value={browserQuery}
                  onChange={(event) => setBrowserQuery(event.target.value)}
                  placeholder="Search by insured, claim #, or type"
                />
                <div className="filter-row claims-browser-filter-row">
                  <button type="button" className={`filter-chip ${browserFilter === "all" ? "active" : ""}`} onClick={() => setBrowserFilter("all")}>All</button>
                  <button type="button" className={`filter-chip ${browserFilter === "starred" ? "active" : ""}`} onClick={() => setBrowserFilter("starred")}>Starred</button>
                  <button type="button" className={`filter-chip ${browserFilter === "watch" ? "active" : ""}`} onClick={() => setBrowserFilter("watch")}>Watch</button>
                </div>
                <div className="claims-browser-utility">
                  <span className="claims-browser-utility-chip">{railClaims.length} shown</span>
                  <span className="claims-browser-utility-chip">{railClaimsSource.filter((claim) => claim.starred).length} starred</span>
                </div>
              </div>

              <div className="claims-browser-subhead">
                {railMode === "open" ? "Open files" : railMode === "stored" ? "Closed files" : "Deleted files"}
              </div>
              <div className="list" style={{ marginTop: 12 }}>
                {railClaims.map((claim) => {
                  const progress = computeClaimProgress(claim);
                  return (
                    <div key={claim.id} className={`card claims-browser-card ${activeClaimId === claim.id ? "active" : ""}`}>
                      <button
                        className="claim-card-button"
                        style={{ textAlign: "left" }}
                        onClick={() => {
                          setActiveClaimId(claim.id);
                          if (railMode !== "deleted") {
                            setRailMode(railMode);
                          }
                        }}
                      >
                        <div className="section-heading">
                          <strong className="claim-name-with-flag">
                            {claim.underReview ? <span className="review-triangle" aria-hidden="true">▲</span> : null}
                            <span>{claim.insuredName}</span>
                          </strong>
                          <span className={`star-chip ${claim.starred ? "active" : ""}`}>{"\u2605"}</span>
                        </div>
                        <div className="muted" style={{ marginTop: 6 }}>
                          {claim.claimNumber} | {claim.deletedAt ? "Deleted" : claim.status} | {progress}% progress
                        </div>
                        {railMode !== "deleted" ? (
                          <div className="progress-track" style={{ marginTop: 10 }}>
                            <span style={{ width: `${progress}%`, background: getProgressTone(progress) }} />
                          </div>
                        ) : null}
                      </button>
                      {railMode === "deleted" ? (
                        <div className="action-strip" style={{ marginTop: 12 }}>
                          <button type="button" className="ghost-button" onClick={() => void handleRestoreStoredClaim(claim.id)}>Restore</button>
                          <button type="button" className="ghost-button" onClick={() => void handleDeleteStoredClaim(claim.id)}>Delete</button>
                        </div>
                      ) : null}
                      {railMode === "stored" ? (
                        <div className="action-strip" style={{ marginTop: 12 }}>
                          <button type="button" className="ghost-button" onClick={() => void handleRestoreStoredClaim(claim.id)}>Restore</button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {railClaims.length === 0 ? (
                  <div className="card">
                    {railMode === "open" ? "No active claims are currently available." : railMode === "stored" ? "No closed claims are currently available." : "The deleted claims bin is empty."}
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <div className="claims-browser-collapsed-summary">
              <button type="button" className={`claims-mode-mini-button ${railMode === "open" ? "active" : ""}`} onClick={() => setRailMode("open")}>Open</button>
              <button type="button" className={`claims-mode-mini-button ${railMode === "stored" ? "active" : ""}`} onClick={() => setRailMode("stored")}>Closed</button>
              <button type="button" className={`claims-mode-mini-button ${railMode === "deleted" ? "active" : ""}`} onClick={() => setRailMode("deleted")}>Deleted</button>
            </div>
          )}
        </div>

        <div className="panel">
          {railMode === "deleted" ? (
            <div className="page-grid">
              <div className="section-heading">
                <div>
                  <h3 style={{ margin: 0 }}>Deleted Claims Bin</h3>
                  <div className="muted" style={{ marginTop: 6 }}>Review deleted claims, restore them, or remove them permanently.</div>
                </div>
              </div>
              <div className="list">
                {deletedClaims.map((claim) => (
                  <div key={claim.id} className="history-row prominent-row">
                    <div className="action-item-copy">
                      <strong>{claim.insuredName}</strong>
                      <div className="muted">{claim.claimNumber}</div>
                      <div className="muted">Deleted {claim.deletedAt?.slice(0, 10) || "Unknown date"}</div>
                    </div>
                    <div className="action-strip">
                      <button type="button" className="ghost-button" onClick={() => void handleRestoreStoredClaim(claim.id)}>Restore</button>
                      <button type="button" className="ghost-button" onClick={() => void handleDeleteStoredClaim(claim.id)}>Delete Permanently</button>
                    </div>
                  </div>
                ))}
                {deletedClaims.length === 0 ? <div className="card">No deleted claims are currently stored.</div> : null}
              </div>
            </div>
          ) : activeClaim ? (
            <div className="list">
              <div className="claim-workspace-tabs">
                <button type="button" className={`workspace-tab-button ${workspaceTab === "workflow" ? "active" : ""}`} onClick={() => setWorkspaceTab("workflow")}>
                  <strong>Claim workflow</strong>
                  <span>Work the live file, checklist, notes, and actions.</span>
                </button>
                {!isManagerWorkspace ? (
                  <button type="button" className={`workspace-tab-button ${workspaceTab === "customization" ? "active" : ""}`} onClick={() => setWorkspaceTab("customization")}>
                    <strong>Customize</strong>
                    <span>Edit this claim's phrases and checklist wording only.</span>
                  </button>
                ) : null}
                <span className="claims-role-pill">{isManagerWorkspace ? "Manager view" : "Adjuster view"}</span>
              </div>
              {workspaceTab === "customization" ? (
                <ChecklistCustomizationWizard
                  embedded
                  claim={activeClaim}
                  getManagerHint={(stepKey) => getStepHint(stepKey)}
                  onClaimUpdated={() => void refreshClaims(activeClaim.id)}
                />
              ) : null}
              {workspaceTab === "workflow" ? (
              <>
              <div className={`card summary-card ${activeClaim.status === "closed" ? "closed-theme" : ""}`}>
                <div className="section-heading">
                  <strong className="claim-name-with-flag">
                    {activeClaim.underReview ? <span className="review-triangle" aria-hidden="true">▲</span> : null}
                    <span>{activeClaim.insuredName}</span>
                  </strong>
                  <div className="action-strip">
                    {!isManagerWorkspace ? <button type="button" className={`star-button ${activeClaim.starred ? "active" : ""}`} onClick={() => void handleToggleStar()}>{"\u2605"}</button> : null}
                    <button type="button" className="ghost-button" onClick={() => setSummaryCollapsed((current) => !current)}>
                      {summaryCollapsed ? "Expand Summary" : "Compress Summary"}
                    </button>
                  </div>
                </div>
                <div className="muted" style={{ marginTop: 6 }}>{activeClaim.claimNumber} | {activeClaim.lossType.toUpperCase()} | {activeClaim.status}</div>
                {evaluateClaimFlag(activeClaim) ? (
                  <div className={`risk-badge ${evaluateClaimFlag(activeClaim)?.color}`}>
                    Level {evaluateClaimFlag(activeClaim)?.level}: {evaluateClaimFlag(activeClaim)?.reason}
                  </div>
                ) : null}
                <div className="progress-track" style={{ marginTop: 12 }}>
                  <span style={{ width: `${computeClaimProgress(activeClaim)}%`, background: getProgressTone(computeClaimProgress(activeClaim)) }} />
                </div>
                {!summaryCollapsed ? (
                  <div className="summary-grid">
                    <div><span className="muted">Policy</span><strong>{activeClaim.policyNumber}</strong></div>
                    <div><span className="muted">Policy inception</span><strong>{activeClaim.policyInceptionDate || "Pending"}</strong></div>
                    <div><span className="muted">Next action</span><strong>{activeClaim.nextAction}</strong></div>
                    <div><span className="muted">Pinned concern</span><strong>{activeClaim.concerns}</strong></div>
                  </div>
                ) : null}
              </div>

              <div className="card">
                <div className="section-heading">
                  <strong>Claim actions</strong>
                  {!isManagerWorkspace ? (
                    <div className="action-strip action-strip-wrap">
                      <button type="button" className={`ghost-button milestone-action-button ${activeClaim.contactDate ? "active" : ""}`} onClick={() => void handleMarkContacted()}>
                        {activeClaim.contactDate ? "Contact Logged" : "Mark Contacted"}
                      </button>
                      <button type="button" className={`ghost-button milestone-action-button ${activeClaim.inspectionDate ? "active" : ""}`} onClick={() => void handleMarkInspectionCompleted()}>
                        {activeClaim.inspectionDate ? "Inspection Logged" : "Inspection Completed"}
                      </button>
                      <button type="button" className={`ghost-button milestone-action-button ${activeClaim.paymentDate ? "active" : ""}`} onClick={() => void handleMarkPaymentMade()}>
                        {activeClaim.paymentDate ? "Payment Logged" : "Payment Made"}
                      </button>
                      <button type="button" className="ghost-button" onClick={() => void handleStatusChange("closed")}>Close Claim</button>
                      <button type="button" className="ghost-button" onClick={() => void handleDeleteClaim()}>Delete Claim</button>
                    </div>
                  ) : (
                    <div className="action-strip action-strip-wrap">
                      <button type="button" className={`ghost-button milestone-action-button ${activeClaim.underReview ? "active" : ""}`} onClick={() => void handleToggleUnderReview()}>
                        {activeClaim.underReview ? "Under Review" : "Mark Under Review"}
                      </button>
                    </div>
                  )}
                </div>
                <div className="milestone-row">
                  <div className="milestone">Contacted {activeClaim.contactDate || "Pending"}</div>
                  <div className="milestone">Inspected {activeClaim.inspectionDate || "Pending"}</div>
                  <div className="milestone">Paid {activeClaim.paymentDate || "Pending"}</div>
                </div>
              </div>

              <div className="page-grid two-col">
                <div className="card spotlight-card">
                  <div className="section-heading">
                    <strong>Pinned notes</strong>
                    <div className="action-strip">
                      <span className="muted">{activeClaim.pinnedNotes.length} saved</span>
                      <button type="button" className="ghost-button" onClick={() => setPinnedCollapsed((current) => !current)}>
                        {pinnedCollapsed ? "Expand" : "Minimize"}
                      </button>
                    </div>
                  </div>
                  <div className="list" style={{ marginTop: 10 }}>
                    {visiblePinnedNotes.map((note) => (
                      <div key={note.id} className="history-row prominent-row">
                        <div>{note.body}</div>
                        {!isManagerWorkspace ? <button type="button" className="ghost-button" onClick={() => void handleDeletePinned(note.id)}>Delete</button> : null}
                      </div>
                    ))}
                  </div>
                  {!pinnedCollapsed ? (
                    <>
                      <textarea rows={3} value={pinnedDraft} onChange={(event) => setPinnedDraft(event.target.value)} placeholder="Add a pinned note that should stay visible above the checklist." readOnly={isManagerWorkspace} />
                      {!isManagerWorkspace ? <div className="note-actions"><button type="button" className="ghost-button" onClick={() => void handleAddPinnedNote()}>Pin Note</button></div> : null}
                    </>
                  ) : null}
                </div>

                <div className="card spotlight-card">
                  <div className="section-heading">
                    <strong>Action plan</strong>
                    <div className="action-strip">
                      <span className="muted">{visibleActionItems.length} open{actionPlanCollapsed ? "" : ` of ${activeClaim.actionItems.length}`}</span>
                      <button type="button" className="ghost-button" onClick={() => setActionPlanCollapsed((current) => !current)}>
                        {actionPlanCollapsed ? "Expand" : "Minimize"}
                      </button>
                    </div>
                  </div>
                  <div className="list" style={{ marginTop: 10 }}>
                    {visibleActionItems.map((item) => (
                      <div key={item.id} className={`history-row prominent-row ${item.completed ? "completed-action" : "pending-action"}`}>
                        <div className="action-item-copy">
                          <strong>{item.text}</strong>
                          <div className="muted">Expected completion: {item.dueDate || "Not set"}</div>
                        </div>
                        <div className="action-strip">
                          {!isManagerWorkspace ? (
                            <>
                              <button type="button" className="ghost-button" onClick={() => void handleToggleAction(item.id)}>
                                {item.completed ? "Reopen" : "Complete"}
                              </button>
                              <button type="button" className="ghost-button" onClick={() => void handleDeleteAction(item.id)}>Delete</button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                  {!actionPlanCollapsed ? (
                    <>
                      <textarea rows={3} value={actionDraft} onChange={(event) => setActionDraft(event.target.value)} placeholder="Add an action plan item for follow-up." readOnly={isManagerWorkspace} />
                      <label>
                        Expected completion date
                        <input type="date" value={actionDueDate} onChange={(event) => setActionDueDate(event.target.value)} disabled={isManagerWorkspace} />
                      </label>
                      {!isManagerWorkspace ? <div className="note-actions"><button type="button" className="ghost-button" onClick={() => void handleAddActionItem()}>Add Action Plan</button></div> : null}
                    </>
                  ) : null}
                </div>
              </div>

              <div className="card">
                <strong>Checklist steps</strong>
                <div className="list" style={{ marginTop: 10 }}>
                  {activeClaim.steps.map((step) => {
                    const stepProgress = Math.round((step.items.filter((item) => item.checked).length / step.items.length) * 100);
                    const managerHint = getStepHint(step.key);
                    return (
                      <div key={step.key} className="card">
                        <div className="section-heading">
                          <strong>{step.label}</strong>
                          <span className="muted">{stepProgress}%</span>
                        </div>
                        <div className="progress-track progress-track-tight" style={{ marginTop: 10 }}>
                          <span style={{ width: `${stepProgress}%`, background: getProgressTone(stepProgress) }} />
                        </div>
                        <div className="checklist-list">
                          {step.items.map((item) => (
                            isManagerWorkspace ? (
                              <div key={item.key} className={`checklist-item ${item.checked ? "checked" : ""}`}>
                                <span className={`checklist-box ${item.checked ? "checked" : ""}`} aria-hidden="true">
                                  {item.checked ? "✓" : ""}
                                </span>
                                <span className="checklist-row-copy">{item.label}</span>
                                <span className="checklist-indicator">{item.checked ? "Done" : "Open"}</span>
                              </div>
                            ) : (
                              <button
                                key={item.key}
                                type="button"
                                className={`checklist-row-button ${item.checked ? "checked" : ""}`}
                                onClick={() => void handleToggleItem(step.key, item.key)}
                              >
                                <span className={`checklist-box ${item.checked ? "checked" : ""}`} aria-hidden="true">
                                  {item.checked ? "✓" : ""}
                                </span>
                                <span className="checklist-row-copy">{item.label}</span>
                                <span className="checklist-indicator">{item.checked ? "Done" : "Open"}</span>
                              </button>
                            )
                          ))}
                        </div>
                        {managerHint ? <div className="manager-hint-banner">{managerHint}</div> : null}
                        <label className="full-span">
                          Step notes
                          <textarea rows={3} value={step.notes} onChange={(event) => void handleStepNotesChange(step.key, event.target.value)} placeholder="Add claim-specific notes for this step." readOnly={isManagerWorkspace} />
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <div className="section-heading">
                  <strong>Generated File Note</strong>
                  <div className="action-strip">
                    <button type="button" className="ghost-button" onClick={() => void handleGenerateNote()}>
                      Generate File Note
                    </button>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => void polishFileNote(generatedNote).then(setPolishedNote)}
                      disabled={!generatedNote}
                    >
                      AI Polish Note
                    </button>
                  </div>
                </div>
                <pre className="note-preview">{generatedNote || "Click Generate File Note to populate this section."}</pre>
                {polishedNote ? <pre className="note-preview">{polishedNote}</pre> : null}
              </div>
              </>
              ) : null}
            </div>
          ) : (
            <div className="card">No claim selected.</div>
          )}
        </div>
      </div>
    </section>
  );
}
