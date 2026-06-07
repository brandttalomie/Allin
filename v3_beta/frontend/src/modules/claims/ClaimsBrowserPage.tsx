import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ClaimRecord } from "../../../../shared/src";
import { Breadcrumbs } from "../../components/Breadcrumbs";
import { PageIntro } from "../../components/PageIntro";
import { ToastStack, type ToastItem } from "../../components/ToastStack";
import { computeClaimProgress, daysBetween } from "../../lib/metrics";
import { getClaims, getDeletedClaims, getStoredClaims, toggleClaimStar, toggleClaimUnderReview, updateClaimStatus } from "../../services/api";
import { getWorkspaceSession, getWorkspaceSessionEventName } from "../../services/session";

type BrowserPool = "active" | "closed" | "deleted" | "all";
type BrowserSort =
  | "notice-of-loss"
  | "longest-open"
  | "longest-since-paid"
  | "longest-since-contact"
  | "longest-since-inspection"
  | "claimant"
  | "exposure";
type BrowserDirection = "highest" | "lowest";
type BrowserSubset = "all" | "starred" | "under-review" | "pending" | "closed" | "deleted";
type BrowserViewMode = "grid" | "list";
type BrowserDateRange = "all" | "7" | "30" | "90";
type BrowserDetailTab = "overview" | "timeline" | "notes";

const CLAIM_BROWSER_STATE_KEY = "allin-claims-browser-state";
const CLAIM_BROWSER_SEARCH_HISTORY_KEY = "allin-claims-browser-searches";
const today = new Date().toISOString().slice(0, 10);

interface ClaimsBrowserState {
  pool: BrowserPool;
  sort: BrowserSort;
  direction: BrowserDirection;
  subset: BrowserSubset;
  query: string;
  advancedOpen: boolean;
  statusFilter: "all" | ClaimRecord["status"];
  lossTypeFilter: "all" | ClaimRecord["lossType"];
  dateRange: BrowserDateRange;
  exposureBand: number;
  viewMode: BrowserViewMode;
}

function getBrowserState(userId: string): ClaimsBrowserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${CLAIM_BROWSER_STATE_KEY}-${userId}`);
    return raw ? (JSON.parse(raw) as ClaimsBrowserState) : null;
  } catch {
    return null;
  }
}

function setBrowserState(userId: string, state: ClaimsBrowserState) {
  window.localStorage.setItem(`${CLAIM_BROWSER_STATE_KEY}-${userId}`, JSON.stringify(state));
}

function getSearchHistory(userId: string) {
  if (typeof window === "undefined") return [] as string[];
  try {
    const raw = window.localStorage.getItem(`${CLAIM_BROWSER_SEARCH_HISTORY_KEY}-${userId}`);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function setSearchHistory(userId: string, values: string[]) {
  window.localStorage.setItem(`${CLAIM_BROWSER_SEARCH_HISTORY_KEY}-${userId}`, JSON.stringify(values.slice(0, 5)));
}

function parseCurrency(value?: string) {
  if (!value) return 0;
  const parsed = Number.parseFloat(value.replace(/[^0-9.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function getExposureValue(claim: ClaimRecord) {
  return parseCurrency(claim.limits.covA) + parseCurrency(claim.limits.covB) + parseCurrency(claim.limits.covC) + parseCurrency(claim.limits.covD);
}

function formatCompactCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
    notation: value >= 1000 ? "compact" : "standard",
  }).format(value);
}

function formatShortDate(date?: string) {
  if (!date) return "Pending";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(parsed);
}

function getRelativeDateLabel(date?: string) {
  if (!date) return "Pending";
  const days = daysBetween(date, today);
  if (days === null) return date;
  if (days <= 1) return "Today";
  if (days < 7) return `${days}d ago`;
  return formatShortDate(date);
}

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
    case "exposure":
      return getExposureValue(claim);
    case "claimant":
      return claim.insuredName.toLowerCase().charCodeAt(0);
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
    case "claimant":
      return "Claimant";
    case "exposure":
      return "Exposure";
    default:
      return "Days";
  }
}

function getStatusTone(claim: ClaimRecord) {
  if (claim.deletedAt) return "neutral";
  if (claim.underReview) return "review";
  if (claim.status === "pending") return "pending";
  if (claim.status === "closed") return "closed";
  return "open";
}

function getStatusLabel(claim: ClaimRecord) {
  if (claim.deletedAt) return "Deleted";
  if (claim.underReview) return "Review";
  if (claim.status === "pending") return "Pending";
  if (claim.status === "closed") return "Closed";
  return "Open";
}

function getAmountBandThreshold(value: number) {
  if (value <= 100000) return 100000;
  if (value <= 250000) return 250000;
  if (value <= 500000) return 500000;
  return 1000000;
}

export function ClaimsBrowserPage() {
  const navigate = useNavigate();
  const initialSession = getWorkspaceSession();
  const rememberedState = getBrowserState(initialSession.userId);
  const [activeClaims, setActiveClaims] = useState<ClaimRecord[]>([]);
  const [closedClaims, setClosedClaims] = useState<ClaimRecord[]>([]);
  const [deletedClaims, setDeletedClaims] = useState<ClaimRecord[]>([]);
  const [pool, setPool] = useState<BrowserPool>(rememberedState?.pool ?? "all");
  const [sort, setSort] = useState<BrowserSort>(rememberedState?.sort ?? "notice-of-loss");
  const [direction, setDirection] = useState<BrowserDirection>(rememberedState?.direction ?? "highest");
  const [subset, setSubset] = useState<BrowserSubset>(rememberedState?.subset ?? "all");
  const [query, setQuery] = useState(rememberedState?.query ?? "");
  const [advancedOpen, setAdvancedOpen] = useState(rememberedState?.advancedOpen ?? false);
  const [statusFilter, setStatusFilter] = useState<"all" | ClaimRecord["status"]>(rememberedState?.statusFilter ?? "all");
  const [lossTypeFilter, setLossTypeFilter] = useState<"all" | ClaimRecord["lossType"]>(rememberedState?.lossTypeFilter ?? "all");
  const [dateRange, setDateRange] = useState<BrowserDateRange>(rememberedState?.dateRange ?? "all");
  const [exposureBand, setExposureBand] = useState<number>(rememberedState?.exposureBand ?? 1000000);
  const [viewMode, setViewMode] = useState<BrowserViewMode>(rememberedState?.viewMode ?? "grid");
  const [detailTab, setDetailTab] = useState<BrowserDetailTab>("overview");
  const [sessionDisplayName, setSessionDisplayName] = useState(initialSession.displayName);
  const [sessionUserId, setSessionUserId] = useState(initialSession.userId);
  const [quickViewClaimId, setQuickViewClaimId] = useState<string>("");
  const [selectedClaimIds, setSelectedClaimIds] = useState<string[]>([]);
  const [searchHistory, setSearchHistoryState] = useState<string[]>(() => getSearchHistory(initialSession.userId));
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  function pushToast(toast: Omit<ToastItem, "id">) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((current) => [...current, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((entry) => entry.id !== id));
    }, 3000);
  }

  async function refreshBrowserClaims() {
    setIsLoading(true);
    await Promise.all([getClaims(), getStoredClaims(), getDeletedClaims()]).then(([active, closed, deleted]) => {
      setActiveClaims(active);
      setClosedClaims(closed);
      setDeletedClaims(deleted);
      setIsLoading(false);
    });
  }

  useEffect(() => {
    void refreshBrowserClaims();
  }, []);

  useEffect(() => {
    const eventName = getWorkspaceSessionEventName();
    const syncBrowser = () => {
      const session = getWorkspaceSession();
      setSessionDisplayName(session.displayName);
      setSessionUserId(session.userId);
      setSearchHistoryState(getSearchHistory(session.userId));
      void refreshBrowserClaims();
    };
    window.addEventListener(eventName, syncBrowser);
    return () => window.removeEventListener(eventName, syncBrowser);
  }, []);

  useEffect(() => {
    setBrowserState(sessionUserId, {
      pool,
      sort,
      direction,
      subset,
      query,
      advancedOpen,
      statusFilter,
      lossTypeFilter,
      dateRange,
      exposureBand,
      viewMode,
    });
  }, [advancedOpen, dateRange, direction, exposureBand, lossTypeFilter, pool, query, sessionUserId, sort, statusFilter, subset, viewMode]);

  const allClaims = useMemo(() => [...activeClaims, ...closedClaims, ...deletedClaims], [activeClaims, closedClaims, deletedClaims]);
  const browserStats = useMemo(() => {
    const nonDeleted = allClaims.filter((claim) => !claim.deletedAt);
    const totalExposure = nonDeleted.reduce((sum, claim) => sum + getExposureValue(claim), 0);
    const pendingReview = nonDeleted.filter((claim) => claim.underReview || claim.status === "pending").length;
    const openAgeValues = nonDeleted
      .filter((claim) => claim.status !== "closed")
      .map((claim) => daysBetween(claim.assignmentDate || claim.notificationDate || claim.lossDate, today) ?? 0);
    const averageOpenAge = openAgeValues.length ? Math.round(openAgeValues.reduce((sum, value) => sum + value, 0) / openAgeValues.length) : 0;
    return [
      { label: "Total Claims", value: `${nonDeleted.length}`, note: `${activeClaims.length} open now`, tone: "blue" },
      { label: "Pending Review", value: `${pendingReview}`, note: `${allClaims.filter((claim) => claim.underReview).length} flagged`, tone: "amber" },
      { label: "Total Exposure", value: formatCompactCurrency(totalExposure), note: "Across visible inventory", tone: "green" },
      { label: "Avg Processing Time", value: `${averageOpenAge}d`, note: "Average open-file age", tone: "violet" },
    ];
  }, [activeClaims, allClaims]);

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

  const filteredClaims = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return subsetClaims.filter((claim) => {
      if (statusFilter !== "all" && claim.status !== statusFilter) return false;
      if (lossTypeFilter !== "all" && claim.lossType !== lossTypeFilter) return false;
      if (getAmountBandThreshold(getExposureValue(claim)) > exposureBand) return false;
      if (dateRange !== "all") {
        const age = daysBetween(claim.notificationDate || claim.lossDate, today) ?? 0;
        if (age > Number(dateRange)) return false;
      }
      if (!normalizedQuery) return true;
      return `${claim.insuredName} ${claim.claimNumber} ${claim.lossType} ${claim.assignedDisplayName ?? ""} ${claim.policyNumber} ${claim.description}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [dateRange, exposureBand, lossTypeFilter, query, statusFilter, subsetClaims]);

  const sortedClaims = useMemo(() => {
    return [...filteredClaims].sort((a, b) => {
      if (sort === "claimant") {
        const result = a.insuredName.localeCompare(b.insuredName);
        return direction === "highest" ? result : result * -1;
      }
      const left = getMetricValue(a, sort);
      const right = getMetricValue(b, sort);
      return direction === "highest" ? right - left : left - right;
    });
  }, [direction, filteredClaims, sort]);

  const openClaimsSorted = useMemo(
    () =>
      [...activeClaims].sort(
        (a, b) =>
          (daysBetween(a.notificationDate || a.lossDate, today) ?? 0) -
          (daysBetween(b.notificationDate || b.lossDate, today) ?? 0),
      ),
    [activeClaims],
  );

  const activeFilterCount = useMemo(() => {
    return [
      subset !== "all",
      pool !== "all",
      statusFilter !== "all",
      lossTypeFilter !== "all",
      dateRange !== "all",
      exposureBand !== 1000000,
      query.trim().length > 0,
    ].filter(Boolean).length;
  }, [dateRange, exposureBand, lossTypeFilter, pool, query, statusFilter, subset]);

  const openStarredCount = useMemo(() => activeClaims.filter((claim) => claim.starred).length, [activeClaims]);
  const openReviewCount = useMemo(() => activeClaims.filter((claim) => claim.underReview || claim.status === "pending").length, [activeClaims]);
  const quickViewClaim = sortedClaims.find((claim) => claim.id === quickViewClaimId) ?? null;
  const suggestedQueries = ["under review water", "pending hail", "starred wind", "open claims"];
  const recentlyTouched = useMemo(() => {
    return [...allClaims]
      .filter((claim) => !claim.deletedAt)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 3);
  }, [allClaims]);

  function toggleSelectedClaim(claimId: string) {
    setSelectedClaimIds((current) => (
      current.includes(claimId)
        ? current.filter((id) => id !== claimId)
        : [...current, claimId]
    ));
  }

  async function runBatchStatus(status: ClaimRecord["status"]) {
    if (!selectedClaimIds.length) return;
    const updateCount = selectedClaimIds.length;
    await Promise.all(selectedClaimIds.map((claimId) => updateClaimStatus(claimId, status)));
    await refreshBrowserClaims();
    setSelectedClaimIds([]);
    pushToast({ title: "Batch update complete", body: `${updateCount} claims set to ${status}.`, tone: "success" });
  }

  function rememberSearch(value: string) {
    const normalized = value.trim();
    if (!normalized) return;
    const nextHistory = [normalized, ...searchHistory.filter((entry) => entry !== normalized)].slice(0, 5);
    setSearchHistoryState(nextHistory);
    setSearchHistory(sessionUserId, nextHistory);
  }

  function resetFilters() {
    setPool("all");
    setSort("notice-of-loss");
    setDirection("highest");
    setSubset("all");
    setQuery("");
    setStatusFilter("all");
    setLossTypeFilter("all");
    setDateRange("all");
    setExposureBand(1000000);
  }

  useEffect(() => {
    if (!sortedClaims.length) {
      setQuickViewClaimId("");
      return;
    }

    if (!quickViewClaimId || !sortedClaims.some((claim) => claim.id === quickViewClaimId)) {
      setQuickViewClaimId(sortedClaims[0].id);
    }
  }, [quickViewClaimId, sortedClaims]);

  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Claims Browser"
        title="Claim Briefing"
        description={`${sessionDisplayName} view for triaging, sorting, and acting on claim inventory without leaving the browser.`}
      />
      <Breadcrumbs
        items={[
          { label: "Dashboard" },
          { label: "Claims Browser", current: true },
        ]}
      />

      <div className="claims-browser-overview-grid">
        {browserStats.map((stat) => (
          <div key={stat.label} className={`card claims-browser-stat-card claims-browser-stat-${stat.tone}`}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
            <div className="muted">{stat.note}</div>
          </div>
        ))}
      </div>

      <div className="wizard-shell claims-browser-wizard-shell">
        <div className="panel wizard-nav claims-browser-left-rail">
          <div className="prominent-row">
            <div>
              <h3 style={{ margin: 0 }}>Browser Wizard</h3>
              <div className="muted" style={{ marginTop: 6 }}>Search, narrow, inspect, then act.</div>
            </div>
            <span className="claims-browser-count">{sortedClaims.length} matches</span>
          </div>

          <div className="claims-browser-stage-strip">
            <div className="claims-browser-stage-card active"><span>1</span><strong>Search</strong></div>
            <div className="claims-browser-stage-card"><span>2</span><strong>Browse</strong></div>
            <div className="claims-browser-stage-card"><span>3</span><strong>Inspect</strong></div>
            <div className="claims-browser-stage-card"><span>4</span><strong>Act</strong></div>
          </div>

          <div className="claims-browser-summary-strip">
            <div className="claims-browser-summary-pill">
              <span>Open</span>
              <strong>{activeClaims.length}</strong>
            </div>
            <div className="claims-browser-summary-pill">
              <span>Starred</span>
              <strong>{openStarredCount}</strong>
            </div>
            <div className="claims-browser-summary-pill">
              <span>Watch</span>
              <strong>{openReviewCount}</strong>
            </div>
            <div className="claims-browser-summary-pill">
              <span>Filters</span>
              <strong>{activeFilterCount}</strong>
            </div>
          </div>

          <div className="card claims-browser-step-card">
            <div className="prominent-row">
              <strong>Search claims</strong>
              <span className="muted">Step 1</span>
            </div>
            <input
              style={{ marginTop: 10 }}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onBlur={(event) => rememberSearch(event.target.value)}
              placeholder="Claim number, insured, policy, adjuster, or summary"
            />
            <div className="claims-browser-chip-wrap" style={{ marginTop: 10 }}>
              {searchHistory.map((entry) => (
                <button key={entry} type="button" className="filter-chip" onClick={() => setQuery(entry)}>
                  {entry}
                </button>
              ))}
              {suggestedQueries.filter((entry) => !searchHistory.includes(entry)).map((entry) => (
                <button key={entry} type="button" className="filter-chip" onClick={() => setQuery(entry)}>
                  {entry}
                </button>
              ))}
            </div>
          </div>

          <div className="card claims-browser-step-card">
            <div className="prominent-row">
              <strong>Quick filters</strong>
              <div className="action-strip">
                {activeFilterCount ? (
                  <button type="button" className="ghost-button" onClick={resetFilters}>Reset</button>
                ) : null}
                <button type="button" className="ghost-button" onClick={() => setAdvancedOpen((current) => !current)}>
                  {advancedOpen ? "Hide advanced" : "Show advanced"}
                </button>
              </div>
            </div>

            <div className="claims-browser-filter-block">
              <label>
                <span className="muted">Subset</span>
                <select value={subset} onChange={(event) => setSubset(event.target.value as BrowserSubset)}>
                  <option value="all">All claims</option>
                  <option value="starred">Starred</option>
                  <option value="under-review">Under review</option>
                  <option value="pending">Pending</option>
                  <option value="closed">Closed</option>
                  <option value="deleted">Deleted</option>
                </select>
              </label>
              <label>
                <span className="muted">Pool</span>
                <select value={pool} onChange={(event) => setPool(event.target.value as BrowserPool)}>
                  <option value="all">All pools</option>
                  <option value="active">Active</option>
                  <option value="closed">Closed</option>
                  <option value="deleted">Deleted</option>
                </select>
              </label>
              <label>
                <span className="muted">Status</span>
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | ClaimRecord["status"])}>
                  <option value="all">Any status</option>
                  <option value="open">Open</option>
                  <option value="pending">Pending</option>
                  <option value="closed">Closed</option>
                </select>
              </label>
              <label>
                <span className="muted">Claim type</span>
                <select value={lossTypeFilter} onChange={(event) => setLossTypeFilter(event.target.value as "all" | ClaimRecord["lossType"])}>
                  <option value="all">All types</option>
                  <option value="water">Water</option>
                  <option value="wind">Wind</option>
                  <option value="hail">Hail</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>
                <span className="muted">Notice range</span>
                <select value={dateRange} onChange={(event) => setDateRange(event.target.value as BrowserDateRange)}>
                  <option value="all">Any time</option>
                  <option value="7">Last 7 days</option>
                  <option value="30">Last 30 days</option>
                  <option value="90">Last 90 days</option>
                </select>
              </label>
              <label>
                <span className="muted">Exposure band</span>
                <select value={String(exposureBand)} onChange={(event) => setExposureBand(Number(event.target.value))}>
                  <option value="100000">Up to $100k</option>
                  <option value="250000">Up to $250k</option>
                  <option value="500000">Up to $500k</option>
                  <option value="1000000">Any exposure</option>
                </select>
              </label>
            </div>

            {advancedOpen ? (
              <div className="claims-browser-advanced-grid" style={{ marginTop: 12 }}>
                <label>
                  <span className="muted">Rank by</span>
                  <select value={sort} onChange={(event) => setSort(event.target.value as BrowserSort)}>
                    <option value="notice-of-loss">Notice of loss age</option>
                    <option value="longest-open">Longest open</option>
                    <option value="longest-since-paid">Longest since paid</option>
                    <option value="longest-since-contact">Longest since contact</option>
                    <option value="longest-since-inspection">Longest since inspection</option>
                    <option value="exposure">Exposure</option>
                    <option value="claimant">Claimant</option>
                  </select>
                </label>
                <label>
                  <span className="muted">Order</span>
                  <select value={direction} onChange={(event) => setDirection(event.target.value as BrowserDirection)}>
                    <option value="highest">Highest first</option>
                    <option value="lowest">Lowest first</option>
                  </select>
                </label>
                <label>
                  <span className="muted">View mode</span>
                  <div className="claims-browser-view-toggle">
                    <button type="button" className={`filter-chip ${viewMode === "grid" ? "active" : ""}`} onClick={() => setViewMode("grid")}>Grid</button>
                    <button type="button" className={`filter-chip ${viewMode === "list" ? "active" : ""}`} onClick={() => setViewMode("list")}>List</button>
                  </div>
                </label>
              </div>
            ) : null}
          </div>

          <div className="card claims-browser-open-card">
            <div className="section-heading">
              <strong>Recently active</strong>
              <span className="claims-browser-count">{recentlyTouched.length}</span>
            </div>
            <div className="claim-browser-open-lane compact">
              {recentlyTouched.map((claim) => (
                <button
                  key={claim.id}
                  type="button"
                  className="claim-browser-open-chip"
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey) {
                      window.open(`/claims?claimId=${claim.id}`, "_blank");
                      return;
                    }
                    navigate(`/claims?claimId=${claim.id}`);
                  }}
                >
                  <strong className="claim-name-with-flag">
                    {claim.underReview ? <span className="review-triangle" aria-hidden="true">▲</span> : null}
                    <span>{claim.insuredName}</span>
                  </strong>
                  <span>{getRelativeDateLabel(claim.updatedAt)}</span>
                </button>
              ))}
            </div>
            <div className="claims-browser-subhead">
              <span>All Open Claims</span>
              <span className="claims-browser-subhead-meta">{openClaimsSorted.length}</span>
            </div>
            <div className="claim-browser-open-lane">
              {openClaimsSorted.map((claim) => (
                <button
                  key={claim.id}
                  type="button"
                  className="claim-browser-open-chip"
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey) {
                      window.open(`/claims?claimId=${claim.id}`, "_blank");
                      return;
                    }
                    navigate(`/claims?claimId=${claim.id}`);
                  }}
                >
                  <strong className="claim-name-with-flag">
                    {claim.underReview ? <span className="review-triangle" aria-hidden="true">▲</span> : null}
                    <span>{claim.insuredName}</span>
                  </strong>
                  <span>{claim.claimNumber}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="panel claims-browser-main-panel">
          <div className="section-heading">
            <div>
              <h3 style={{ margin: 0 }}>Ranked Claim Briefing</h3>
              <div className="muted" style={{ marginTop: 6 }}>
                Ranked by {getMetricLabel(sort).toLowerCase()} with a live inspection panel on the right.
              </div>
            </div>
            <div className="claims-browser-toolbar">
              <div className="claims-browser-view-toggle">
                <button type="button" className={`filter-chip ${viewMode === "grid" ? "active" : ""}`} onClick={() => setViewMode("grid")}>Grid</button>
                <button type="button" className={`filter-chip ${viewMode === "list" ? "active" : ""}`} onClick={() => setViewMode("list")}>List</button>
              </div>
              <span className="claims-browser-count">{sortedClaims.length} claims</span>
            </div>
          </div>

          <div className="card claims-browser-rank-panel" style={{ marginTop: 14 }}>
            <div className="prominent-row">
              <strong>Bulk actions</strong>
              <span className="claims-browser-count">{selectedClaimIds.length} selected</span>
            </div>
            <div className="claims-browser-rank-grid" style={{ marginTop: 12 }}>
              <div className="muted">Use selection checkboxes, then update the batch in place.</div>
              <div className="action-strip action-strip-wrap">
                <button type="button" className="ghost-button" disabled={!selectedClaimIds.length} onClick={() => void runBatchStatus("pending")}>Request Info</button>
                <button type="button" className="ghost-button" disabled={!selectedClaimIds.length} onClick={() => void runBatchStatus("closed")}>Approve / Close</button>
              </div>
            </div>
          </div>

          <div className="claims-browser-briefing-layout claims-browser-briefing-layout-extended" style={{ marginTop: 14 }}>
            <div className={`claims-browser-briefing-list ${viewMode === "list" ? "list-mode" : "grid-mode"}`}>
              {isLoading ? <div className="card skeleton-card"><div className="skeleton-line skeleton-line-short" /><div className="skeleton-line" /><div className="skeleton-line skeleton-line-tall" /></div> : null}
              {sortedClaims.map((claim, index) => {
                const metricValue = getMetricValue(claim, sort);
                const progress = computeClaimProgress(claim);
                const isSelected = claim.id === quickViewClaimId;
                const exposure = getExposureValue(claim);
                return (
                  <div
                    key={claim.id}
                    className={`card claim-browser-brief-card ${isSelected ? "active" : ""} ${viewMode === "list" ? "claim-browser-brief-card-list" : "claim-browser-brief-card-grid"}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setQuickViewClaimId(claim.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setQuickViewClaimId(claim.id);
                      }
                    }}
                  >
                    <div className="claim-browser-brief-grid">
                      <div className="claim-browser-select-box" onClick={(event) => event.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedClaimIds.includes(claim.id)}
                          onChange={() => toggleSelectedClaim(claim.id)}
                          aria-label={`Select ${claim.insuredName}`}
                        />
                      </div>
                      <div className="claim-browser-brief-copy">
                        <div className="claim-browser-rank-line">
                          <span className="claims-browser-utility-chip">#{index + 1}</span>
                          <span className={`claims-browser-status-badge status-${getStatusTone(claim)}`}>{getStatusLabel(claim)}</span>
                        </div>
                        <strong className="claim-name-with-flag claim-browser-card-title">
                          {claim.underReview ? <span className="review-triangle" aria-hidden="true">▲</span> : null}
                          <span>{claim.insuredName}</span>
                        </strong>
                        <div className="muted" style={{ marginTop: 6 }}>
                          {claim.claimNumber} | {claim.lossType.toUpperCase()} | {claim.assignedDisplayName ?? "Unassigned"}
                        </div>
                        <div className="claims-browser-card-meta">
                          <span>{formatShortDate(claim.notificationDate)}</span>
                          <span>{formatCompactCurrency(exposure)}</span>
                          <span>{progress}% complete</span>
                        </div>
                        <div className="muted" style={{ marginTop: 8 }}>{claim.nextAction}</div>
                      </div>
                      <div className="claim-browser-metric-box">
                        <span>{getMetricLabel(sort)}</span>
                        <strong>{sort === "exposure" ? formatCompactCurrency(metricValue) : metricValue}</strong>
                      </div>
                    </div>
                    {!claim.deletedAt ? (
                      <div className="progress-track" style={{ marginTop: 12 }}>
                        <span style={{ width: `${progress}%`, background: progress >= 100 ? "var(--success)" : progress >= 50 ? "var(--warning)" : "var(--danger)" }} />
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {!sortedClaims.length ? <div className="card">No claims are available for the selected browser view.</div> : null}
            </div>

            {quickViewClaim ? (
              <aside className="claims-browser-preview-panel claims-browser-preview-panel-rich">
                <div className="quick-view-header">
                  <div>
                    <strong>{quickViewClaim.insuredName}</strong>
                    <div className="muted" style={{ marginTop: 6 }}>{quickViewClaim.claimNumber} | {quickViewClaim.lossType.toUpperCase()}</div>
                  </div>
                  <span className={`claims-browser-status-badge status-${getStatusTone(quickViewClaim)}`}>{getStatusLabel(quickViewClaim)}</span>
                </div>

                <div className="claims-browser-preview-tabrow">
                  <button type="button" className={`filter-chip ${detailTab === "overview" ? "active" : ""}`} onClick={() => setDetailTab("overview")}>Overview</button>
                  <button type="button" className={`filter-chip ${detailTab === "timeline" ? "active" : ""}`} onClick={() => setDetailTab("timeline")}>Timeline</button>
                  <button type="button" className={`filter-chip ${detailTab === "notes" ? "active" : ""}`} onClick={() => setDetailTab("notes")}>Notes</button>
                </div>

                {detailTab === "overview" ? (
                  <>
                    <div className="summary-grid claims-browser-preview-grid" style={{ marginTop: 14 }}>
                      <div><span className="muted">Status</span><strong>{quickViewClaim.status}</strong></div>
                      <div><span className="muted">Assigned</span><strong>{quickViewClaim.assignedDisplayName ?? "Unassigned"}</strong></div>
                      <div><span className="muted">Notice of loss</span><strong>{formatShortDate(quickViewClaim.notificationDate)}</strong></div>
                      <div><span className="muted">Progress</span><strong>{computeClaimProgress(quickViewClaim)}%</strong></div>
                      <div><span className="muted">Policy</span><strong>{quickViewClaim.policyType}</strong></div>
                      <div><span className="muted">Exposure</span><strong>{formatCompactCurrency(getExposureValue(quickViewClaim))}</strong></div>
                      <div className="full-span"><span className="muted">Next action</span><strong>{quickViewClaim.nextAction || "Not entered"}</strong></div>
                      <div className="full-span"><span className="muted">Loss summary</span><strong>{quickViewClaim.description || "Not entered"}</strong></div>
                    </div>
                    <div className="action-strip action-strip-wrap claims-browser-preview-actions" style={{ marginTop: 16 }}>
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={() => void toggleClaimStar(quickViewClaim.id).then(() => refreshBrowserClaims()).then(() => pushToast({ title: "Claim updated", body: "Star status changed." }))}
                      >
                        {quickViewClaim.starred ? "Unstar" : "Star"}
                      </button>
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={() => void toggleClaimUnderReview(quickViewClaim.id).then(() => refreshBrowserClaims()).then(() => pushToast({ title: "Claim updated", body: "Review status changed.", tone: "warning" }))}
                      >
                        {quickViewClaim.underReview ? "Remove review" : "Needs review"}
                      </button>
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={() => void updateClaimStatus(quickViewClaim.id, "pending").then(() => refreshBrowserClaims()).then(() => pushToast({ title: "Claim updated", body: "Claim marked pending." }))}
                      >
                        Request Info
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={(event) => {
                          if (event.metaKey || event.ctrlKey) {
                            window.open(`/claims?claimId=${quickViewClaim.id}`, "_blank");
                            return;
                          }
                          navigate(`/claims?claimId=${quickViewClaim.id}`);
                        }}
                      >
                        Open Workspace
                      </button>
                    </div>
                  </>
                ) : null}

                {detailTab === "timeline" ? (
                  <div className="claims-browser-timeline-list">
                    {quickViewClaim.history.slice().reverse().slice(0, 8).map((entry) => (
                      <div key={entry.id} className="claims-browser-timeline-item">
                        <div className="claims-browser-timeline-dot" />
                        <div>
                          <strong>{entry.message}</strong>
                          <div className="muted">{formatShortDate(entry.createdAt)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {detailTab === "notes" ? (
                  <div className="claims-browser-notes-panel">
                    <div className="claims-browser-note-card">
                      <span className="muted">Pinned concerns</span>
                      <strong>{quickViewClaim.concerns || "No insured concern entered."}</strong>
                    </div>
                    <div className="claims-browser-note-card">
                      <span className="muted">Checklist notes</span>
                      <strong>{quickViewClaim.steps.map((step) => step.notes).filter(Boolean).slice(0, 2).join(" ") || "No checklist notes entered."}</strong>
                    </div>
                  </div>
                ) : null}
              </aside>
            ) : null}
          </div>
        </div>
      </div>

      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((current) => current.filter((entry) => entry.id !== id))} />
    </section>
  );
}
