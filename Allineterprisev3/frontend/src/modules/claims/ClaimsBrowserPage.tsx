import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ClaimRecord } from "../../../../shared/src";
import { PageIntro } from "../../components/PageIntro";
import { computeClaimProgress, daysBetween } from "../../lib/metrics";
import { getClaims, getDeletedClaims, getStoredClaims } from "../../services/api";

type BrowserPool = "active" | "closed" | "deleted" | "all";
type BrowserSort =
  | "notice-of-loss"
  | "longest-open"
  | "longest-since-paid"
  | "longest-since-contact"
  | "longest-since-inspection";
type BrowserDirection = "highest" | "lowest";
type BrowserSubset = "all" | "starred" | "under-review" | "pending" | "closed" | "deleted";

const today = new Date().toISOString().slice(0, 10);

function getMetricValue(claim: ClaimRecord, sort: BrowserSort) {
  switch (sort) {
    case "notice-of-loss":
      return daysBetween(claim.notificationDate || claim.lossDate, today) ?? 0;
    case "longest-open":
      return daysBetween(claim.assignmentDate || claim.notificationDate || claim.lossDate, today) ?? 0;
    case "longest-since-paid":
      return claim.paymentDate ? daysBetween(claim.paymentDate, today) ?? 0 : 999;
    case "longest-since-contact":
      return claim.contactDate ? daysBetween(claim.contactDate, today) ?? 0 : 999;
    case "longest-since-inspection":
      return claim.inspectionDate ? daysBetween(claim.inspectionDate, today) ?? 0 : 999;
    default:
      return 0;
  }
}

function getMetricLabel(sort: BrowserSort) {
  switch (sort) {
    case "notice-of-loss":
      return "Days since notice of loss";
    case "longest-open":
      return "Days open";
    case "longest-since-paid":
      return "Days since paid";
    case "longest-since-contact":
      return "Days since contact";
    case "longest-since-inspection":
      return "Days since inspection";
    default:
      return "Days";
  }
}

export function ClaimsBrowserPage() {
  const navigate = useNavigate();
  const [activeClaims, setActiveClaims] = useState<ClaimRecord[]>([]);
  const [closedClaims, setClosedClaims] = useState<ClaimRecord[]>([]);
  const [deletedClaims, setDeletedClaims] = useState<ClaimRecord[]>([]);
  const [pool, setPool] = useState<BrowserPool>("all");
  const [sort, setSort] = useState<BrowserSort>("notice-of-loss");
  const [direction, setDirection] = useState<BrowserDirection>("highest");
  const [subset, setSubset] = useState<BrowserSubset>("all");

  useEffect(() => {
    void Promise.all([getClaims(), getStoredClaims(), getDeletedClaims()]).then(([active, closed, deleted]) => {
      setActiveClaims(active);
      setClosedClaims(closed);
      setDeletedClaims(deleted);
    });
  }, []);

  const poolClaims = useMemo(() => {
    switch (pool) {
      case "active":
        return activeClaims;
      case "closed":
        return closedClaims;
      case "deleted":
        return deletedClaims;
      default:
        return [...activeClaims, ...closedClaims, ...deletedClaims];
    }
  }, [activeClaims, closedClaims, deletedClaims, pool]);

  const subsetClaims = useMemo(() => {
    switch (subset) {
      case "starred":
        return poolClaims.filter((claim) => claim.starred);
      case "under-review":
        return poolClaims.filter((claim) => claim.underReview);
      case "pending":
        return poolClaims.filter((claim) => claim.status === "pending" && !claim.deletedAt);
      case "closed":
        return poolClaims.filter((claim) => claim.status === "closed" && !claim.deletedAt);
      case "deleted":
        return poolClaims.filter((claim) => Boolean(claim.deletedAt));
      default:
        return poolClaims;
    }
  }, [poolClaims, subset]);

  const sortedClaims = useMemo(() => {
    return [...subsetClaims].sort((a, b) => {
      const left = getMetricValue(a, sort);
      const right = getMetricValue(b, sort);
      return direction === "highest" ? right - left : left - right;
    });
  }, [direction, subsetClaims, sort]);

  const openClaimsSorted = useMemo(
    () =>
      [...activeClaims].sort(
        (a, b) =>
          (daysBetween(a.notificationDate || a.lossDate, today) ?? 0) -
          (daysBetween(b.notificationDate || b.lossDate, today) ?? 0),
      ),
    [activeClaims],
  );

  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Claims Browser"
        title="Claim Briefing Wizard"
        description="Sort the full inventory by timing criteria, move between active, closed, deleted, or combined views, and open the right file faster."
      />

      <div className="wizard-shell">
        <div className="panel wizard-nav">
          <h3 style={{ marginTop: 0 }}>Briefing Controls</h3>
          <div className="card">
            <div className="section-heading">
              <strong>All Open Claims</strong>
              <span className="claims-browser-count">{activeClaims.length}</span>
            </div>
            <div className="muted" style={{ marginTop: 8, marginBottom: 10 }}>
              Every active claim is visible here in one lane so the adjuster can quickly scan the whole live inventory.
            </div>
            <div className="claim-browser-open-lane">
              {openClaimsSorted.map((claim) => (
                <button key={claim.id} type="button" className="claim-browser-open-chip" onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                  <strong className="claim-name-with-flag">
                    {claim.underReview ? <span className="review-triangle" aria-hidden="true">▲</span> : null}
                    <span>{claim.insuredName}</span>
                  </strong>
                  <span>{claim.claimNumber}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="list">
            <button type="button" className={`step-pill step-pill-button ${pool === "all" ? "active" : ""}`} onClick={() => setPool("all")}>
              <span>1</span>
              <div>
                <strong>All Claims</strong>
                <div className="muted">Combine active, closed, and deleted inventory.</div>
              </div>
            </button>
            <button type="button" className={`step-pill step-pill-button ${pool === "active" ? "active" : ""}`} onClick={() => setPool("active")}>
              <span>2</span>
              <div>
                <strong>Active</strong>
                <div className="muted">Focus on live files that need handling attention.</div>
              </div>
            </button>
            <button type="button" className={`step-pill step-pill-button ${pool === "closed" ? "active" : ""}`} onClick={() => setPool("closed")}>
              <span>3</span>
              <div>
                <strong>Closed</strong>
                <div className="muted">Review completed files and payment timing history.</div>
              </div>
            </button>
            <button type="button" className={`step-pill step-pill-button ${pool === "deleted" ? "active" : ""}`} onClick={() => setPool("deleted")}>
              <span>4</span>
              <div>
                <strong>Deleted</strong>
                <div className="muted">Audit removed files without leaving the browser.</div>
              </div>
            </button>
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <strong>Subset View</strong>
            <div className="filter-row claims-browser-filter-row" style={{ marginTop: 12 }}>
              <button type="button" className={`filter-chip ${subset === "all" ? "active" : ""}`} onClick={() => setSubset("all")}>All</button>
              <button type="button" className={`filter-chip ${subset === "starred" ? "active" : ""}`} onClick={() => setSubset("starred")}>Starred</button>
              <button type="button" className={`filter-chip ${subset === "under-review" ? "active" : ""}`} onClick={() => setSubset("under-review")}>Under Review</button>
              <button type="button" className={`filter-chip ${subset === "pending" ? "active" : ""}`} onClick={() => setSubset("pending")}>Pending</button>
              <button type="button" className={`filter-chip ${subset === "closed" ? "active" : ""}`} onClick={() => setSubset("closed")}>Closed</button>
              <button type="button" className={`filter-chip ${subset === "deleted" ? "active" : ""}`} onClick={() => setSubset("deleted")}>Deleted</button>
            </div>
            <div className="muted" style={{ marginTop: 10 }}>
              Use the markings already present across the platform to narrow the ranked briefing below.
            </div>
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <strong>Rank by</strong>
            <select value={sort} onChange={(event) => setSort(event.target.value as BrowserSort)}>
              <option value="notice-of-loss">Notice of loss age</option>
              <option value="longest-open">Longest open</option>
              <option value="longest-since-paid">Longest since paid</option>
              <option value="longest-since-contact">Longest since contact</option>
              <option value="longest-since-inspection">Longest since inspection</option>
            </select>
            <select value={direction} onChange={(event) => setDirection(event.target.value as BrowserDirection)}>
              <option value="highest">Highest first</option>
              <option value="lowest">Lowest first</option>
            </select>
            <div className="muted" style={{ marginTop: 10 }}>
              Current briefing: {getMetricLabel(sort)} with {direction === "highest" ? "largest" : "smallest"} values first.
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="section-heading">
            <div>
              <h3 style={{ margin: 0 }}>Ranked Claim Briefing</h3>
              <div className="muted" style={{ marginTop: 6 }}>
                Claims are ranked by {getMetricLabel(sort).toLowerCase()} from the current {subset === "all" ? "full" : subset.replace("-", " ")} subset.
              </div>
            </div>
            <span className="claims-browser-count">{sortedClaims.length} claims</span>
          </div>

          <div className="list" style={{ marginTop: 14 }}>
            {sortedClaims.map((claim, index) => {
              const metricValue = getMetricValue(claim, sort);
              const progress = computeClaimProgress(claim);
              return (
                <button key={claim.id} type="button" className="card claim-browser-brief-card" onClick={() => navigate(`/claims?claimId=${claim.id}`)}>
                  <div className="prominent-row">
                    <div className="claim-browser-brief-copy">
                      <div className="claim-browser-rank-line">
                        <span className="claims-browser-utility-chip">#{index + 1}</span>
                        <strong className="claim-name-with-flag">
                          {claim.underReview ? <span className="review-triangle" aria-hidden="true">▲</span> : null}
                          <span>{claim.insuredName}</span>
                        </strong>
                      </div>
                      <div className="muted" style={{ marginTop: 6 }}>
                        {claim.claimNumber} | {claim.lossType.toUpperCase()} | {claim.deletedAt ? "Deleted" : claim.status}
                      </div>
                      <div className="muted" style={{ marginTop: 8 }}>{claim.nextAction}</div>
                    </div>
                    <div className="claim-browser-metric-box">
                      <span>{getMetricLabel(sort)}</span>
                      <strong>{metricValue}</strong>
                    </div>
                  </div>
                  {!claim.deletedAt ? (
                    <div className="progress-track" style={{ marginTop: 12 }}>
                      <span style={{ width: `${progress}%`, background: progress >= 100 ? "var(--success)" : progress >= 50 ? "var(--warning)" : "var(--danger)" }} />
                    </div>
                  ) : null}
                </button>
              );
            })}
            {!sortedClaims.length ? <div className="card">No claims are available for the selected browser view.</div> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
