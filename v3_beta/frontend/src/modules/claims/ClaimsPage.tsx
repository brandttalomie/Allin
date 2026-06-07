import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { ClaimRecord, ManagerHint, ManagerSuggestion } from "../../../../shared/src";
import { Breadcrumbs } from "../../components/Breadcrumbs";
import { PageIntro } from "../../components/PageIntro";
import { PhotoStudioSystem } from "../../components/PhotoStudioSystem";
import { QuickPhotoReviewPanel } from "../../components/QuickPhotoReviewPanel";
import { ToastStack, type ToastItem } from "../../components/ToastStack";
import { ChecklistCustomizationWizard } from "../customization/ChecklistCustomizationWizard";
import { useDeviceType } from "../../lib/useDeviceType";
import { computeClaimProgress, evaluateClaimFlag } from "../../lib/metrics";
import { getClaimPhotoEntries } from "../../services/claimPhotos";
import { getWorkspaceSession, getWorkspaceSessionEventName } from "../../services/session";

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

interface BrowserSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

declare global {
  interface Window {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  }
}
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
  getManagerSuggestions,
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
type ClaimWorkspaceTab = "workflow" | "customization" | "claim-info" | "quick-photos" | "photo-studio";
type MobileClaimSort = "recent" | "urgent" | "progress";

const CLAIMS_PAGE_STORAGE_KEY = "allin-claims-page-state";
const CLAIMS_RECENT_STORAGE_KEY = "allin-claims-recent";
const PHOTO_CLAIM_STORAGE_KEY = "claims-os-photo-claim-id";

interface ClaimsPageState {
  railMode: ClaimRailMode;
  workspaceTab: ClaimWorkspaceTab;
  summaryCollapsed: boolean;
  pinnedCollapsed: boolean;
  actionPlanCollapsed: boolean;
  browserQuery: string;
  browserFilter: "all" | "starred" | "watch";
  browserCollapsed: boolean;
  focusMode: boolean;
  activeClaimId?: string;
}

function getClaimsPageState(userId: string): ClaimsPageState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${CLAIMS_PAGE_STORAGE_KEY}-${userId}`);
    return raw ? (JSON.parse(raw) as ClaimsPageState) : null;
  } catch {
    return null;
  }
}

function setClaimsPageState(userId: string, state: ClaimsPageState) {
  window.localStorage.setItem(`${CLAIMS_PAGE_STORAGE_KEY}-${userId}`, JSON.stringify(state));
}

function getRecentClaimIds(userId: string) {
  if (typeof window === "undefined") return [] as string[];
  try {
    const raw = window.localStorage.getItem(`${CLAIMS_RECENT_STORAGE_KEY}-${userId}`);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function setRecentClaimIds(userId: string, claimIds: string[]) {
  window.localStorage.setItem(`${CLAIMS_RECENT_STORAGE_KEY}-${userId}`, JSON.stringify(claimIds.slice(0, 5)));
}

function getProgressTone(value: number) {
  if (value >= 100) return "var(--success)";
  if (value >= 50) return "var(--warning)";
  return "var(--danger)";
}

function itemNeedsPhotos(stepLabel: string, itemLabel: string) {
  const normalized = `${stepLabel} ${itemLabel}`.toLowerCase();
  return (
    normalized.includes("inspect")
    || normalized.includes("damage")
    || normalized.includes("document")
    || normalized.includes("photo")
  );
}

function shouldUsePhotoStudioShortcut(stepLabel: string) {
  const normalized = stepLabel.toLowerCase();
  return normalized.includes("inspection & damage review") || normalized.includes("estimate & evaluation");
}

export function ClaimsPage() {
  const deviceType = useDeviceType();
  const navigate = useNavigate();
  const initialSession = getWorkspaceSession();
  const rememberedState = getClaimsPageState(initialSession.userId);
  const [searchParams] = useSearchParams();
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [storedClaims, setStoredClaims] = useState<ClaimRecord[]>([]);
  const [deletedClaims, setDeletedClaims] = useState<ClaimRecord[]>([]);
  const [managerHints, setManagerHints] = useState<ManagerHint[]>([]);
  const [managerSuggestions, setManagerSuggestions] = useState<ManagerSuggestion[]>([]);
  const [activeClaimId, setActiveClaimId] = useState<string>(rememberedState?.activeClaimId ?? "");
  const [railMode, setRailMode] = useState<ClaimRailMode>(rememberedState?.railMode ?? "open");
  const [summaryCollapsed, setSummaryCollapsed] = useState(rememberedState?.summaryCollapsed ?? false);
  const [generatedNote, setGeneratedNote] = useState("");
  const [polishedNote, setPolishedNote] = useState("");
  const [pinnedDraft, setPinnedDraft] = useState("");
  const [actionDraft, setActionDraft] = useState("");
  const [actionDueDate, setActionDueDate] = useState("");
  const [workspaceTab, setWorkspaceTab] = useState<ClaimWorkspaceTab>(rememberedState?.workspaceTab ?? "workflow");
  const [workspaceRole, setWorkspaceRole] = useState<"adjuster" | "manager">(initialSession.role);
  const [sessionUserId, setSessionUserId] = useState(initialSession.userId);
  const [sessionDisplayName, setSessionDisplayName] = useState(initialSession.displayName);
  const [pinnedCollapsed, setPinnedCollapsed] = useState(rememberedState?.pinnedCollapsed ?? false);
  const [actionPlanCollapsed, setActionPlanCollapsed] = useState(rememberedState?.actionPlanCollapsed ?? false);
  const [browserQuery, setBrowserQuery] = useState(rememberedState?.browserQuery ?? "");
  const [browserFilter, setBrowserFilter] = useState<"all" | "starred" | "watch">(rememberedState?.browserFilter ?? "all");
  const [browserCollapsed, setBrowserCollapsed] = useState(rememberedState?.browserCollapsed ?? false);
  const [focusMode, setFocusMode] = useState(rememberedState?.focusMode ?? false);
  const [completionCelebrating, setCompletionCelebrating] = useState(false);
  const [mobileNotesOpen, setMobileNotesOpen] = useState(false);
  const [mobileFieldDictating, setMobileFieldDictating] = useState(false);
  const [mobileFieldSavedAt, setMobileFieldSavedAt] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [recentClaimIds, setRecentClaimIdsState] = useState<string[]>(() => getRecentClaimIds(initialSession.userId));
  const [mobileClaimSort, setMobileClaimSort] = useState<MobileClaimSort>("recent");
  const [isLoading, setIsLoading] = useState(true);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSpeechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  function pushToast(toast: Omit<ToastItem, "id">) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((current) => [...current, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((entry) => entry.id !== id));
    }, 3000);
  }

  function dismissToast(id: string) {
    setToasts((current) => current.filter((entry) => entry.id !== id));
  }

  async function refreshClaims(nextActiveClaimId?: string) {
    const active = await getClaims();
    const stored = await getStoredClaims();
    const deleted = await getDeletedClaims();
    setClaims(active);
    setStoredClaims(stored);
    setDeletedClaims(deleted);
    setActiveClaimId((current) => nextActiveClaimId ?? searchParams.get("claimId") ?? current ?? active[0]?.id ?? "");
    setIsLoading(false);
  }

  useEffect(() => {
    void refreshClaims();
    void getManagerHints().then(setManagerHints);
    void getManagerSuggestions().then(setManagerSuggestions);
    const handleReset = () => {
      void refreshClaims();
      void getManagerHints().then(setManagerHints);
    };
    window.addEventListener(SANDBOX_DATA_RESET_EVENT, handleReset);
    return () => window.removeEventListener(SANDBOX_DATA_RESET_EVENT, handleReset);
  }, [searchParams]);

  useEffect(() => {
    const eventName = getWorkspaceSessionEventName();
    const syncRole = () => {
      const session = getWorkspaceSession();
      setWorkspaceRole(session.role);
      setSessionUserId(session.userId);
      setSessionDisplayName(session.displayName);
      setRecentClaimIdsState(getRecentClaimIds(session.userId));
      void refreshClaims();
    };
    window.addEventListener(eventName, syncRole);
    return () => window.removeEventListener(eventName, syncRole);
  }, []);

  useEffect(() => {
    setClaimsPageState(sessionUserId, {
      railMode,
      workspaceTab,
      summaryCollapsed,
      pinnedCollapsed,
      actionPlanCollapsed,
      browserQuery,
      browserFilter,
      browserCollapsed,
      focusMode,
      activeClaimId,
    });
  }, [
    activeClaimId,
    actionPlanCollapsed,
    browserCollapsed,
    browserFilter,
    browserQuery,
    focusMode,
    pinnedCollapsed,
    railMode,
    sessionUserId,
    summaryCollapsed,
    workspaceTab,
  ]);

  const activeClaim = claims.find((claim) => claim.id === activeClaimId) ?? null;
  const activeClaimPhotoEntries = useMemo(
    () => (activeClaim ? getClaimPhotoEntries(activeClaim.id) : []),
    [activeClaim],
  );
  const mobileChecklistItems = useMemo(() => {
    if (!activeClaim) return [];
    let firstOpenSeen = false;
    return activeClaim.steps.flatMap((step) => step.items.map((item) => {
      const active = !item.checked && !firstOpenSeen;
      if (active) firstOpenSeen = true;
      return {
        stepKey: step.key,
        itemKey: item.key,
        stepLabel: step.label,
        label: item.label,
        checked: item.checked,
        active,
        requiresPhotos: itemNeedsPhotos(step.label, item.label),
      };
    }));
  }, [activeClaim]);
  const allVisibleClaims = useMemo(() => [...claims, ...storedClaims, ...deletedClaims], [claims, storedClaims, deletedClaims]);
  const openClaims = useMemo(() => claims.filter((claim) => claim.status !== "closed"), [claims]);
  const mobileSortedOpenClaims = useMemo(() => {
    const recentIndex = new Map(recentClaimIds.map((claimId, index) => [claimId, index]));
    return [...openClaims].sort((left, right) => {
      if (left.id === activeClaimId) return -1;
      if (right.id === activeClaimId) return 1;

      if (mobileClaimSort === "urgent") {
        const leftRisk = evaluateClaimFlag(left)?.level ?? 0;
        const rightRisk = evaluateClaimFlag(right)?.level ?? 0;
        if (rightRisk !== leftRisk) return rightRisk - leftRisk;
      }

      if (mobileClaimSort === "progress") {
        const progressDiff = computeClaimProgress(right) - computeClaimProgress(left);
        if (progressDiff !== 0) return progressDiff;
      }

      const leftRecent = recentIndex.get(left.id) ?? Number.MAX_SAFE_INTEGER;
      const rightRecent = recentIndex.get(right.id) ?? Number.MAX_SAFE_INTEGER;
      if (leftRecent !== rightRecent) return leftRecent - rightRecent;

      return left.claimNumber.localeCompare(right.claimNumber);
    });
  }, [activeClaimId, mobileClaimSort, openClaims, recentClaimIds]);
  const starredOpenClaims = useMemo(() => openClaims.filter((claim) => claim.starred).length, [openClaims]);
  const reviewOpenClaims = useMemo(() => openClaims.filter((claim) => claim.underReview || claim.status === "pending").length, [openClaims]);
  const isManagerWorkspace = workspaceRole === "manager";
  const nextOpenStep = useMemo(() => {
    if (!activeClaim) return null;
    return activeClaim.steps.find((step) => step.items.some((item) => !item.checked)) ?? activeClaim.steps[activeClaim.steps.length - 1] ?? null;
  }, [activeClaim]);
  const nextOpenItem = useMemo(() => {
    if (!nextOpenStep) return null;
    return nextOpenStep.items.find((item) => !item.checked) ?? null;
  }, [nextOpenStep]);
  const claimFlag = useMemo(() => (activeClaim ? evaluateClaimFlag(activeClaim) : null), [activeClaim]);

  useEffect(() => {
    if (!activeClaim) {
      setGeneratedNote("");
      setPolishedNote("");
      return;
    }
  }, [activeClaim]);

  useEffect(() => {
    return () => {
      mobileSpeechRecognitionRef.current?.stop();
      mobileSpeechRecognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!activeClaimId) return;
    const nextRecentIds = [activeClaimId, ...recentClaimIds.filter((id) => id !== activeClaimId)].slice(0, 5);
    setRecentClaimIdsState(nextRecentIds);
    setRecentClaimIds(sessionUserId, nextRecentIds);
  }, [activeClaimId, sessionUserId]);

  async function applyUpdatedClaim(updated: ClaimRecord | null) {
    if (!updated) return;
    await refreshClaims(updated.deletedAt ? undefined : updated.id);
  }

  function getStepHint(stepKey: string) {
    return managerHints.find((hint) => hint.stepKey === stepKey && hint.lossType === activeClaim?.lossType)?.body ?? "";
  }

  function getStepSuggestion(stepKey: string, itemKey: string) {
    return (
      managerSuggestions.find(
        (suggestion) =>
          suggestion.stepKey === stepKey &&
          suggestion.checklistItemKey === itemKey &&
          suggestion.lossType === activeClaim?.lossType,
      )?.body ?? ""
    );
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
    pushToast({
      title: "Claim status updated",
      body: `${activeClaim.insuredName} is now ${status}.`,
      tone: "success",
    });
  }

  async function handleCelebrateClaimCompletion() {
    if (!activeClaim || activeClaim.status === "closed") return;
    const firstPass = window.confirm("Complete this claim now?");
    if (!firstPass) return;
    const secondPass = window.confirm("This will close the file and move it into closed claims. Continue?");
    if (!secondPass) return;
    await applyUpdatedClaim(await updateClaimStatus(activeClaim.id, "closed"));
    setCompletionCelebrating(true);
    window.setTimeout(() => setCompletionCelebrating(false), 2800);
    pushToast({
      title: "Claim completed",
      body: `${activeClaim.insuredName} was moved into closed claims.`,
      tone: "success",
    });
  }

  async function handleDeleteClaim() {
    if (!activeClaim) return;
    const claimName = activeClaim.insuredName;
    const claimId = activeClaim.id;
    if (!window.confirm("Delete this claim from active inventory?")) return;
    if (!window.confirm("Are you sure you want to move this claim to deleted claims?")) return;
    await applyUpdatedClaim(await deleteClaim(activeClaim.id));
    setRailMode("deleted");
    pushToast({
      title: "Claim moved to deleted claims",
      body: `${claimName} can still be restored.`,
      tone: "warning",
      action: {
        label: "Undo",
        onClick: () => {
          void handleRestoreStoredClaim(claimId);
        },
      },
    });
  }

  async function handleRestoreStoredClaim(claimId: string) {
    await applyUpdatedClaim(await restoreStoredClaim(claimId));
    setRailMode("open");
    pushToast({ title: "Claim restored", body: "The claim is back in active inventory.", tone: "success" });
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

  function openClaimPhotoEditor(stepLabel?: string, source = "claims-workspace") {
    if (!activeClaim) return;
    window.localStorage.setItem(PHOTO_CLAIM_STORAGE_KEY, activeClaim.id);
    const params = new URLSearchParams({
      claimId: activeClaim.id,
      source,
    });
    if (stepLabel) params.set("step", stepLabel);
    navigate(`/photos?${params.toString()}`);
  }

  async function handleChecklistItemPress(stepKey: string, itemKey: string, stepLabel: string, itemLabel: string) {
    if (!activeClaim) return;
    const step = activeClaim.steps.find((entry) => entry.key === stepKey);
    const item = step?.items.find((entry) => entry.key === itemKey);
    if (!step || !item) return;

    if (!item.checked && itemNeedsPhotos(stepLabel, itemLabel) && !shouldUsePhotoStudioShortcut(stepLabel)) {
      const uploadNow = window.confirm(`"${itemLabel}" is marked as a photo step. Open the photo report editor now?`);
      if (uploadNow) {
        openClaimPhotoEditor(stepLabel, "claims-checklist");
        pushToast({
          title: "Photo editor opened",
          body: `Uploads will stay tied to ${activeClaim.claimNumber}.`,
          tone: "success",
        });
        return;
      }

      const bypass = window.confirm("Bypass photo upload for now and continue checking this item?");
      if (!bypass) return;

      await handleToggleItem(stepKey, itemKey);
      pushToast({
        title: "Photo upload bypassed",
        body: `${itemLabel} was checked without opening the photo editor.`,
        tone: "warning",
      });
      return;
    }

    await handleToggleItem(stepKey, itemKey);
  }

  async function handleAddPinnedNote() {
    if (!activeClaim || !pinnedDraft.trim()) return;
    await applyUpdatedClaim(await addPinnedNote(activeClaim.id, pinnedDraft));
    setMobileFieldSavedAt(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    setPinnedDraft("");
    pushToast({ title: "Pinned note added", body: "The note will stay visible above the checklist.", tone: "success" });
  }

  function handleMobileFieldDictation() {
    if (mobileFieldDictating) {
      mobileSpeechRecognitionRef.current?.stop();
      setMobileFieldDictating(false);
      return;
    }

    const SpeechRecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionApi) {
      pushToast({
        title: "Dictation unavailable",
        body: "Speech recognition is not available in this browser. You can still type notes below.",
        tone: "warning",
      });
      return;
    }

    const recognition = new SpeechRecognitionApi();
    mobileSpeechRecognitionRef.current = recognition;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .flatMap((result) => Array.from(result))
        .map((entry) => entry.transcript)
        .join(" ")
        .trim();
      if (transcript) {
        setPinnedDraft((current) => `${current.trim()}${current.trim() ? "\n\n" : ""}${transcript}`.trim());
      }
    };
    recognition.onerror = (event) => {
      pushToast({
        title: "Dictation stopped",
        body: event.error ? `Speech recognition reported: ${event.error}.` : "Speech recognition could not complete.",
        tone: "warning",
      });
      setMobileFieldDictating(false);
    };
    recognition.onend = () => {
      setMobileFieldDictating(false);
      mobileSpeechRecognitionRef.current = null;
    };
    setMobileFieldDictating(true);
    recognition.start();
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
    pushToast({ title: "Action plan updated", body: "The new action item was added.", tone: "success" });
  }

  async function handleDeleteAction(actionId: string) {
    if (!activeClaim) return;
    if (!window.confirm("Delete this action plan item?")) return;
    await applyUpdatedClaim(await deleteActionItem(activeClaim.id, actionId));
  }

  async function handleToggleAction(actionId: string) {
    if (!activeClaim) return;
    await applyUpdatedClaim(await toggleActionItem(activeClaim.id, actionId));
    pushToast({ title: "Action plan saved", body: "The action item status changed.", tone: "success" });
  }

  async function handleCreateBlankClaim() {
    const claim = await createBlankClaim();
    await refreshClaims(claim.id);
    setRailMode("open");
    pushToast({ title: "Blank claim created", body: "The new file is ready in the workspace.", tone: "success" });
  }

  function handleShowAllOpenClaims() {
    setRailMode("open");
    setBrowserCollapsed(false);
    setBrowserFilter("all");
    setBrowserQuery("");
    pushToast({ title: "Open claims loaded", body: "Showing the full list of available open claims." });
  }

  async function handleToggleStar() {
    if (!activeClaim) return;
    await applyUpdatedClaim(await toggleClaimStar(activeClaim.id));
    pushToast({ title: activeClaim.starred ? "Star removed" : "Claim starred", body: activeClaim.insuredName });
  }

  async function handleToggleUnderReview() {
    if (!activeClaim) return;
    await applyUpdatedClaim(await toggleClaimUnderReview(activeClaim.id));
    pushToast({ title: "Review status updated", body: activeClaim.insuredName, tone: "warning" });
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
    pushToast({ title: "Generated file note ready", body: "Review the step-based note before polishing.", tone: "success" });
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
  const browserDeskLabel = isManagerWorkspace ? "Manager scope" : `${sessionDisplayName} desk`;
  const recentClaims = recentClaimIds
    .map((id) => allVisibleClaims.find((claim) => claim.id === id))
    .filter((claim): claim is ClaimRecord => Boolean(claim))
    .filter((claim) => claim.id !== activeClaimId);
  const rankedNextClaims = [...openClaims].sort((left, right) => {
    const leftWeight = (left.underReview ? 30 : 0) + (left.status === "pending" ? 15 : 0) + (left.starred ? 10 : 0) - computeClaimProgress(left);
    const rightWeight = (right.underReview ? 30 : 0) + (right.status === "pending" ? 15 : 0) + (right.starred ? 10 : 0) - computeClaimProgress(right);
    return rightWeight - leftWeight;
  });
  const nextPriorityClaim = rankedNextClaims.find((claim) => claim.id !== activeClaimId) ?? null;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTypingTarget = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.tagName === "SELECT" || target?.isContentEditable;
      if (isTypingTarget && event.key !== "Escape") return;

      if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (event.key.toLowerCase() === "j" || event.key.toLowerCase() === "k") {
        event.preventDefault();
        const currentIndex = railClaims.findIndex((claim) => claim.id === activeClaimId);
        if (currentIndex < 0) return;
        const nextIndex = event.key.toLowerCase() === "j"
          ? Math.min(railClaims.length - 1, currentIndex + 1)
          : Math.max(0, currentIndex - 1);
        setActiveClaimId(railClaims[nextIndex]?.id ?? activeClaimId);
        return;
      }

      if (!isManagerWorkspace && event.key.toLowerCase() === "e") {
        event.preventDefault();
        setWorkspaceTab((current) => (current === "workflow" ? "customization" : "workflow"));
        return;
      }

      if (event.key.toLowerCase() === "n" && nextPriorityClaim) {
        event.preventDefault();
        setActiveClaimId(nextPriorityClaim.id);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeClaimId, isManagerWorkspace, nextPriorityClaim, railClaims]);

  if (deviceType === "phone" && !isManagerWorkspace && activeClaim) {
    const progress = computeClaimProgress(activeClaim);
    const checklistDone = mobileChecklistItems.filter((item) => item.checked).length;
    const checklistTotal = mobileChecklistItems.length || 1;
    const claimTitle = `${activeClaim.lossType.charAt(0).toUpperCase()}${activeClaim.lossType.slice(1)} Damage - ${activeClaim.address.split(",")[0] ?? activeClaim.insuredName}`;
    const mobileWorkspaceTabs: Array<{ id: ClaimWorkspaceTab; title: string; detail: string; index: string }> = [
      { id: "workflow", title: "Checklist", detail: "Run the live field checklist.", index: "01" },
      { id: "customization", title: "Customize", detail: "Edit phrases and output rules.", index: "02" },
      { id: "claim-info", title: "Claim info", detail: "Review intake sheet details.", index: "03" },
      { id: "quick-photos", title: "Quick photos", detail: "Check marked photo references.", index: "04" },
      { id: "photo-studio", title: "Photo Studio", detail: "Open the photo workspace.", index: "05" },
    ];

    return (
      <section className="page page-grid claims-mobile-page">
        <div className="claims-mobile-shell">
          <div className="claims-mobile-top">
            <span className="claims-mobile-eyebrow">Claim #{activeClaim.claimNumber}</span>
            <strong>{claimTitle}</strong>
            <div className="claims-mobile-status-row">
              <span className={`dashboard-mobile-claim-badge ${activeClaim.status === "pending" ? "yellow" : activeClaim.status === "closed" ? "green" : "blue"}`}>
                {activeClaim.status === "pending" ? "Pending Review" : activeClaim.status === "closed" ? "Closed" : "Open"}
              </span>
              <span>Updated 2h ago</span>
            </div>
            <div className="claims-mobile-switcher-card">
              <div className="claims-mobile-switcher-head">
                <div>
                  <strong>Open claims</strong>
                  <span>Switch files without leaving the field work view.</span>
                </div>
                <button type="button" className="dashboard-mobile-link-button" onClick={() => navigate("/dashboard")}>
                  Dashboard
                </button>
              </div>
              <div className="claims-mobile-sort-row" aria-label="Sort open claims">
                {(["recent", "urgent", "progress"] as MobileClaimSort[]).map((sortOption) => (
                  <button
                    key={sortOption}
                    type="button"
                    className={`claims-mobile-sort-chip ${mobileClaimSort === sortOption ? "active" : ""}`}
                    onClick={() => setMobileClaimSort(sortOption)}
                  >
                    {sortOption === "recent" ? "Recent" : sortOption === "urgent" ? "Urgent" : "Progress"}
                  </button>
                ))}
              </div>
              <div className="claims-mobile-switcher-list">
                {mobileSortedOpenClaims.slice(0, 4).map((claim) => (
                  <button
                    key={claim.id}
                    type="button"
                    className={`claims-mobile-switcher-item ${claim.id === activeClaim.id ? "active" : ""}`}
                    onClick={() => setActiveClaimId(claim.id)}
                  >
                    <div className="claims-mobile-switcher-primary">
                      <strong>{claim.claimNumber}</strong>
                      <span>{claim.insuredName}</span>
                    </div>
                    <div className="claims-mobile-switcher-secondary">
                      <span>{claim.nextAction || "Open claim"}</span>
                      <span>{computeClaimProgress(claim)}%</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="claims-mobile-workspace-tabs" aria-label="Claim workspace views">
              {mobileWorkspaceTabs.map((tab) => (
                <button type="button" key={tab.id} className={`workspace-tab-button ${workspaceTab === tab.id ? "active" : ""}`} onClick={() => setWorkspaceTab(tab.id)}>
                  <span className="claims-mobile-tab-index" aria-hidden="true">{tab.index}</span>
                  <span className="claims-mobile-tab-copy">
                    <strong>{tab.title}</strong>
                    <span>{tab.detail}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {workspaceTab === "workflow" ? (
          <div className="claims-mobile-checklist-card">
            <div className="claims-mobile-checklist-head">
              <strong>Checklist</strong>
              <span>{checklistDone} of {checklistTotal} complete</span>
            </div>
            <div className="dashboard-mobile-progress-track claims-mobile-progress-track">
              <span className="dashboard-mobile-progress-fill blue" style={{ width: `${progress}%` }} />
            </div>

            <div className="claims-mobile-checklist-list">
              {mobileChecklistItems.map((item) => (
                <div key={`${item.stepKey}-${item.itemKey}`} className={`claims-mobile-checklist-item ${item.checked ? "done" : item.active ? "active" : ""}`}>
                  <button
                    type="button"
                    className="claims-mobile-checklist-main"
                    onClick={() => void handleChecklistItemPress(item.stepKey, item.itemKey, item.stepLabel, item.label)}
                  >
                    <span className={`claims-mobile-checkmark ${item.checked ? "done" : item.active ? "active" : ""}`} aria-hidden="true">
                      {item.checked ? "✓" : ""}
                    </span>
                    <span className="claims-mobile-checklist-copy">
                      <strong>{item.label}</strong>
                      <span>
                        {item.checked
                          ? "Completed 2 days ago"
                          : item.active
                            ? item.requiresPhotos
                              ? "In progress - Upload photos below"
                              : "In progress - Add notes below"
                            : "Not started"}
                      </span>
                    </span>
                  </button>
                  {!item.checked && item.active && item.requiresPhotos ? (
                    <button
                      type="button"
                      className="claims-mobile-inline-photo-button"
                      onClick={() => openClaimPhotoEditor(item.stepLabel, "claims-mobile-inline")}
                    >
                      Upload Photos
                    </button>
                  ) : null}
                </div>
              ))}
            </div>

            {mobileNotesOpen ? (
              <div className="claims-mobile-note-panel animate-slide-up">
                <label>
                  <span>Add Note</span>
                  <textarea
                    rows={3}
                    value={pinnedDraft}
                    onChange={(event) => setPinnedDraft(event.target.value)}
                    placeholder="Add a field note tied to this claim."
                  />
                </label>
                <div className="claims-mobile-note-actions">
                  <button type="button" className="ghost-button" onClick={() => setMobileNotesOpen(false)}>Close</button>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      void handleAddPinnedNote();
                      setMobileNotesOpen(false);
                    }}
                  >
                    Save Note
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          ) : null}

          {workspaceTab === "customization" ? (
            <div className="claims-mobile-checklist-card">
              <div className="claims-mobile-checklist-head">
                <strong>Customize output</strong>
                <span>Adjust checklist phrasing and generated-note parameters.</span>
              </div>
              <div className="customize-embedded-shell">
                <ChecklistCustomizationWizard
                  embedded
                  claim={activeClaim}
                  getManagerHint={(stepKey) => getStepHint(stepKey)}
                  getManagerSuggestion={(stepKey, itemKey) => getStepSuggestion(stepKey, itemKey)}
                  onClaimUpdated={() => void refreshClaims(activeClaim.id)}
                />
              </div>
            </div>
          ) : null}

          {workspaceTab === "claim-info" ? (
            <div className="claims-mobile-checklist-card">
              <div className="claims-mobile-checklist-head">
                <strong>Field review sheet</strong>
                <span>Key claim facts and a field note creator tied to this open file.</span>
              </div>
              <div className="claims-mobile-review-sheet">
                <div className="claims-mobile-review-hero">
                  <span className="claims-mobile-review-kicker">Open claim reference</span>
                  <strong>{activeClaim.insuredName}</strong>
                  <span>{activeClaim.address}</span>
                </div>
                <div className="claims-mobile-review-grid">
                  <div className="claims-mobile-review-item">
                    <span>Claim number</span>
                    <strong>{activeClaim.claimNumber}</strong>
                  </div>
                  <div className="claims-mobile-review-item">
                    <span>Policy number</span>
                    <strong>{activeClaim.policyNumber}</strong>
                  </div>
                  <div className="claims-mobile-review-item">
                    <span>Date of loss</span>
                    <strong>{activeClaim.lossDate || "Not set"}</strong>
                  </div>
                  <div className="claims-mobile-review-item">
                    <span>Loss type</span>
                    <strong>{activeClaim.lossType}</strong>
                  </div>
                  <div className="claims-mobile-review-item">
                    <span>Phone</span>
                    <strong>{activeClaim.phone}</strong>
                  </div>
                  <div className="claims-mobile-review-item">
                    <span>Email</span>
                    <strong>{activeClaim.email}</strong>
                  </div>
                  <div className="claims-mobile-review-item full-span">
                    <span>Concerns</span>
                    <strong>{activeClaim.concerns || "No concerns listed."}</strong>
                  </div>
                  <div className="claims-mobile-review-item full-span">
                    <span>Next action</span>
                    <strong>{activeClaim.nextAction || "Next action not set."}</strong>
                  </div>
                </div>
                <div className="claims-mobile-field-note-card">
                  <div className="claims-mobile-field-note-head">
                    <div>
                      <strong>Field note creator</strong>
                      <span>Dictate or type a quick field note for this claim review sheet.</span>
                    </div>
                    <span className="claims-mobile-field-note-status">
                      {mobileFieldSavedAt ? `Saved ${mobileFieldSavedAt}` : "Not saved yet"}
                    </span>
                  </div>
                  <label className="claims-mobile-field-note-editor">
                    <span>Review note</span>
                    <textarea
                      rows={6}
                      value={pinnedDraft}
                      onChange={(event) => setPinnedDraft(event.target.value)}
                      placeholder="Dictate or type notes from the field while reviewing this claim."
                    />
                  </label>
                  <div className="claims-mobile-field-note-actions">
                    <button type="button" className={`ghost-button ${mobileFieldDictating ? "active" : ""}`} onClick={handleMobileFieldDictation}>
                      {mobileFieldDictating ? "Stop Dictation" : "Dictate Note"}
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handleAddPinnedNote()}
                      disabled={!pinnedDraft.trim()}
                    >
                      Save Field Note
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {workspaceTab === "quick-photos" ? (
            <div className="claims-mobile-checklist-card">
              <div className="claims-mobile-checklist-head">
                <strong>Quick photos</strong>
                <span>Photos marked for quick review from the studio appear here.</span>
              </div>
              <QuickPhotoReviewPanel
                claim={activeClaim}
                entries={activeClaimPhotoEntries.filter((entry) => entry.markedForQuickReview)}
                deviceType={deviceType}
              />
            </div>
          ) : null}

          {workspaceTab === "photo-studio" ? (
            <div className="claims-mobile-checklist-card">
              <div className="claims-mobile-checklist-head">
                <strong>{activeClaim?.insuredName || "Customer Studio"}</strong>
                <span>Main claim photo workspace.</span>
              </div>
              <PhotoStudioSystem claim={activeClaim} deviceType={deviceType} />
            </div>
          ) : null}
        </div>

        {workspaceTab === "workflow" ? (
        <div className="claims-mobile-bottom-actions claims-mobile-bottom-actions-three" aria-label="Mobile claim actions">
          <button type="button" className="ghost-button claims-mobile-bottom-button" onClick={() => setMobileNotesOpen((current) => !current)}>
            Add Note
          </button>
          <button type="button" className="ghost-button claims-mobile-bottom-button" onClick={() => openClaimPhotoEditor(nextOpenStep?.label, "claims-mobile-dock")}>
            Photos
          </button>
          <button type="button" className="primary-button claims-mobile-bottom-button primary" onClick={() => void handleGenerateNote()}>
            Generate File Note
          </button>
        </div>
        ) : null}

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </section>
    );
  }

  if ((deviceType as string) === "__disabled_mobile__" && !isManagerWorkspace && activeClaim) {
    const progress = computeClaimProgress(activeClaim);
    const checklistDone = mobileChecklistItems.filter((item) => item.checked).length;
    const checklistTotal = mobileChecklistItems.length || 1;

    return (
      <section className="page page-grid claims-mobile-page">
        <div className="claims-mobile-shell">
          <div className="claims-mobile-top">
            <span className="claims-mobile-eyebrow">Claim #{activeClaim.claimNumber}</span>
            <strong>{activeClaim.insuredName}</strong>
            <div className="claims-mobile-status-row">
              <span className={`dashboard-mobile-claim-badge ${activeClaim.status === "pending" ? "yellow" : activeClaim.status === "closed" ? "green" : "blue"}`}>
                {activeClaim.status === "pending" ? "Pending Review" : activeClaim.status === "closed" ? "Closed" : "Open"}
              </span>
              <span>Updated 2h ago</span>
            </div>
          </div>

          <div className="claims-mobile-checklist-card">
            <div className="claims-mobile-checklist-head">
              <strong>Checklist</strong>
              <span>{checklistDone} of {checklistTotal} complete</span>
            </div>
            <div className="dashboard-mobile-progress-track claims-mobile-progress-track">
              <span className="dashboard-mobile-progress-fill blue" style={{ width: `${progress}%` }} />
            </div>

            <div className="claims-mobile-checklist-list">
              {mobileChecklistItems.map((item) => (
                <button
                  key={`${item.stepKey}-${item.itemKey}`}
                  type="button"
                  className={`claims-mobile-checklist-item ${item.checked ? "done" : item.active ? "active" : ""}`}
                  onClick={() => void handleToggleItem(item.stepKey, item.itemKey)}
                >
                  <span className={`claims-mobile-checkmark ${item.checked ? "done" : item.active ? "active" : ""}`} aria-hidden="true">
                    {item.checked ? "✓" : ""}
                  </span>
                  <span className="claims-mobile-checklist-copy">
                    <strong>{item.label}</strong>
                    <span>{item.checked ? "Completed" : item.active ? "In progress - Add notes below" : "Not started"}</span>
                  </span>
                </button>
              ))}
            </div>

            {mobileNotesOpen ? (
              <div className="claims-mobile-note-panel animate-slide-up">
                <label>
                  <span>Add Note</span>
                  <textarea
                    rows={3}
                    value={pinnedDraft}
                    onChange={(event) => setPinnedDraft(event.target.value)}
                    placeholder="Add a field note tied to this claim."
                  />
                </label>
                <div className="claims-mobile-note-actions">
                  <button type="button" className="ghost-button" onClick={() => setMobileNotesOpen(false)}>Close</button>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      void handleAddPinnedNote();
                      setMobileNotesOpen(false);
                    }}
                  >
                    Save Note
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="claims-mobile-bottom-actions" aria-label="Mobile claim actions">
          <button type="button" className="ghost-button claims-mobile-bottom-button" onClick={() => setMobileNotesOpen((current) => !current)}>
            Add Note
          </button>
          <button type="button" className="primary-button claims-mobile-bottom-button primary" onClick={() => void handleGenerateNote()}>
            Generate File Note
          </button>
        </div>

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </section>
    );
  }

  return (
    <section className="page page-grid">
      {deviceType === "phone" && activeClaim ? (
        <div className="claims-phone-hero card animate-scale-in">
          <div className="claims-phone-hero-copy">
            <span className="claim-command-kicker">Field claim</span>
            <strong>{activeClaim.insuredName}</strong>
            <span>{activeClaim.claimNumber}</span>
          </div>
          <div className="claims-phone-hero-meta">
            <span className={`metric-pill metric-pill-${activeClaim.status === "pending" ? "yellow" : activeClaim.status === "closed" ? "green" : "blue"}`}>{activeClaim.status}</span>
            <span className="claims-browser-utility-chip">{computeClaimProgress(activeClaim)}% complete</span>
            {activeClaim.nextAction ? <span className="claims-browser-utility-chip">{activeClaim.nextAction}</span> : null}
          </div>
        </div>
      ) : null}
      <PageIntro
        kicker="Claims Module"
        title="Claim Workspace"
        description={isManagerWorkspace
          ? "Manager view across visible claims, closed files, and the deleted claims bin."
          : `${sessionDisplayName} workspace built around the live claim checklist, canned phrasing, and generated file notes.`}
      />
      <Breadcrumbs
        items={[
          { label: isManagerWorkspace ? "Manager Dash" : "Dashboard" },
          { label: "Claims" },
          { label: activeClaim?.insuredName || "Workspace", current: true },
        ]}
      />
      <div className={`claims-layout ${browserCollapsed ? "claims-layout-collapsed" : ""}`}>
        <div className={`panel left-rail ${browserCollapsed ? "left-rail-collapsed" : ""}`}>
          <div className="claims-browser-header">
            <div>
              <h3 style={{ margin: 0 }}>Claims Browser</h3>
              <div className="muted claims-browser-header-subcopy">Open, closed, and deleted files in one rail.</div>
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
                  <strong>Open</strong>
                  <span>{openClaims.length}</span>
                </button>
                <button type="button" className={`claims-mode-button ${railMode === "stored" ? "active" : ""}`} onClick={() => setRailMode("stored")}>
                  <strong>Closed</strong>
                  <span>{storedClaims.length}</span>
                </button>
                <button type="button" className={`claims-mode-button ${railMode === "deleted" ? "active" : ""}`} onClick={() => setRailMode("deleted")}>
                  <strong>Deleted</strong>
                  <span>{deletedClaims.length}</span>
                </button>
              </div>

              <div className="action-strip claims-browser-actions" style={{ marginTop: 10 }}>
                <button type="button" className="primary-button button-with-icon" onClick={() => void handleCreateBlankClaim()}>
                  <span className="button-label">New Claim</span>
                  <span className="button-icon trailing" aria-hidden="true">+</span>
                </button>
                {railMode === "deleted" ? (
                  <button type="button" className="danger-button button-with-icon" onClick={() => void handleEmptyDeletedClaims()}>
                    <span className="button-label">Empty Bin</span>
                    <span className="button-icon trailing" aria-hidden="true">!</span>
                  </button>
                ) : null}
              </div>

              <div className="claims-browser-tools">
                <input
                  ref={searchInputRef}
                  value={browserQuery}
                  onChange={(event) => setBrowserQuery(event.target.value)}
                  placeholder="Search by insured, claim #, or type"
                />
                <div className="filter-row claims-browser-filter-row">
                  <button type="button" className={`filter-chip ${browserFilter === "all" ? "active" : ""}`} onClick={() => setBrowserFilter("all")}>All</button>
                  <button type="button" className={`filter-chip ${browserFilter === "starred" ? "active" : ""}`} onClick={() => setBrowserFilter("starred")}>Starred</button>
                  <button type="button" className={`filter-chip ${browserFilter === "watch" ? "active" : ""}`} onClick={() => setBrowserFilter("watch")}>Watch</button>
                </div>
                <div className="claims-browser-summary-row">
                  <span className="claims-browser-utility-chip">{starredOpenClaims} starred</span>
                  <span className="claims-browser-utility-chip">{reviewOpenClaims} watch</span>
                  <span className="claims-browser-utility-chip">{railClaims.length} shown</span>
                </div>
                {recentClaims.length ? (
                  <label className="claims-browser-recent-label">
                    <span className="muted">Recent</span>
                    <select value="" onChange={(event) => setActiveClaimId(event.target.value)}>
                      <option value="" disabled>Select a recent claim</option>
                      {recentClaims.map((claim) => (
                        <option key={claim.id} value={claim.id}>
                          {claim.insuredName} | {claim.claimNumber}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>

              <div className="claims-browser-subhead">
                <span>{railMode === "open" ? "Open files" : railMode === "stored" ? "Closed files" : "Deleted files"}</span>
                <span className="claims-browser-subhead-meta">{browserDeskLabel}</span>
              </div>
              <div className="list claims-browser-scroll-list" style={{ marginTop: 12 }}>
                {railClaims.map((claim) => {
                  const progress = computeClaimProgress(claim);
                  return (
                    <div key={claim.id} className={`card claims-browser-card ${activeClaimId === claim.id ? "active" : ""}`}>
                      <button
                        type="button"
                        className="claim-card-button"
                        style={{ textAlign: "left" }}
                        onClick={(event) => {
                          if (event.metaKey || event.ctrlKey) {
                            window.open(`/claims?claimId=${claim.id}`, "_blank");
                            return;
                          }
                          setActiveClaimId(claim.id);
                        }}
                      >
                        <div className="section-heading">
                          <strong className="claim-name-with-flag">
                            {claim.underReview ? <span className="review-triangle" aria-hidden="true">▲</span> : null}
                            <span>{claim.insuredName}</span>
                          </strong>
                          <button
                            type="button"
                            className={`star-chip star-chip-button ${claim.starred ? "active" : ""}`}
                            aria-label={claim.starred ? `Unstar ${claim.insuredName}` : `Star ${claim.insuredName}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              void toggleClaimStar(claim.id).then((updated) => {
                                void applyUpdatedClaim(updated);
                                pushToast({ title: claim.starred ? "Star removed" : "Claim starred", body: claim.insuredName });
                              });
                            }}
                          >
                            {"\u2605"}
                          </button>
                        </div>
                        <div className="muted" style={{ marginTop: 6 }}>
                          {claim.claimNumber} | {claim.deletedAt ? "Deleted" : claim.status} | {progress}% progress
                        </div>
                        {isManagerWorkspace ? <div className="muted claim-assignee-line">Assigned to {claim.assignedDisplayName ?? "Unassigned adjuster"}</div> : null}
                        {railMode !== "deleted" ? (
                          <div className="progress-track" style={{ marginTop: 10 }}>
                            <span style={{ width: `${progress}%`, background: getProgressTone(progress) }} />
                          </div>
                        ) : null}
                      </button>
                      {railMode === "deleted" ? (
                        <div className="action-strip" style={{ marginTop: 12 }}>
                          <button type="button" className="ghost-button button-with-icon" onClick={() => void handleRestoreStoredClaim(claim.id)}><span className="button-label">Restore</span></button>
                          <button type="button" className="danger-button button-with-icon" onClick={() => void handleDeleteStoredClaim(claim.id)}><span className="button-label">Delete</span></button>
                        </div>
                      ) : null}
                      {railMode === "stored" ? (
                        <div className="action-strip" style={{ marginTop: 12 }}>
                          <button type="button" className="ghost-button button-with-icon" onClick={() => void handleRestoreStoredClaim(claim.id)}><span className="button-label">Restore</span></button>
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
                      <button type="button" className="ghost-button button-with-icon" onClick={() => void handleRestoreStoredClaim(claim.id)}><span className="button-label">Restore</span></button>
                      <button type="button" className="danger-button button-with-icon" onClick={() => void handleDeleteStoredClaim(claim.id)}><span className="button-label">Delete Permanently</span></button>
                    </div>
                  </div>
                ))}
                {deletedClaims.length === 0 ? <div className="card">No deleted claims are currently stored.</div> : null}
              </div>
            </div>
          ) : isLoading ? (
            <div className="card skeleton-card">
              <div className="skeleton-line skeleton-line-short" />
              <div className="skeleton-line" />
              <div className="skeleton-line" />
              <div className="skeleton-line skeleton-line-tall" />
            </div>
          ) : activeClaim ? (
            <div className="list">
              <div className="claim-workspace-tabs">
                <button type="button" className={`workspace-tab-button ${workspaceTab === "workflow" ? "active" : ""}`} onClick={() => setWorkspaceTab("workflow")}>
                  <strong>Checklist</strong>
                  <span>Work the live claim checklist.</span>
                </button>
                {!isManagerWorkspace ? (
                  <button type="button" className={`workspace-tab-button ${workspaceTab === "customization" ? "active" : ""}`} onClick={() => setWorkspaceTab("customization")}>
                    <strong>Customize output</strong>
                    <span>Edit canned output and checklist parameters for this claim.</span>
                  </button>
                ) : null}
                <button type="button" className={`workspace-tab-button ${workspaceTab === "claim-info" ? "active" : ""}`} onClick={() => setWorkspaceTab("claim-info")}>
                  <strong>Claim info</strong>
                  <span>All available file data.</span>
                </button>
                <button type="button" className={`workspace-tab-button ${workspaceTab === "quick-photos" ? "active" : ""}`} onClick={() => setWorkspaceTab("quick-photos")}>
                  <strong>Quick photos</strong>
                  <span>Reserved for quick-reference marked photos.</span>
                </button>
                <button type="button" className={`workspace-tab-button ${workspaceTab === "photo-studio" ? "active" : ""}`} onClick={() => setWorkspaceTab("photo-studio")}>
                  <strong>Photo Studio</strong>
                  <span>Claim photo workspace lives here now.</span>
                </button>
                <span className="claims-role-pill">{isManagerWorkspace ? "Manager view" : "Adjuster view"}</span>
              </div>
              <div className="workspace-mode-summary">
                {workspaceTab === "workflow"
                  ? "Work the checklist, update milestones, and keep the file moving."
                  : workspaceTab === "customization"
                    ? "Adjust canned phrasing and output parameters so generated file notes match this claim."
                  : workspaceTab === "quick-photos"
                      ? "This claim keeps a reserved quick-photo review area here."
                      : workspaceTab === "photo-studio"
                        ? "The photo workspace now sits beside Quick photos inside Claims."
                      : "Use this reference tab to see all currently available claim information while working the file."}
              </div>
              <div className="claims-workspace-toolbar">
                <div className="claims-workspace-toolbar-copy">
                  <strong>{workspaceTab === "workflow" ? "Live claim workspace" : workspaceTab === "customization" ? "Customize output" : workspaceTab === "quick-photos" ? "Quick photos" : workspaceTab === "photo-studio" ? (activeClaim?.insuredName ?? "Customer Studio") : "Claim reference"}</strong>
                  <span className="muted">
                    {workspaceTab === "workflow"
                      ? "Focused on the current file."
                      : workspaceTab === "customization"
                        ? "Claim-specific checklist phrasing, wrappers, and output controls."
                      : workspaceTab === "quick-photos"
                          ? "Marked quick-review photos from the studio surface."
                          : workspaceTab === "photo-studio"
                            ? "Customer-linked studio workspace for review, markup, and feedback."
                            : "Available file information in one place."}
                  </span>
                </div>
                <div className="action-strip action-strip-wrap">
                  <button type="button" className="ghost-button button-with-icon" onClick={handleShowAllOpenClaims}>
                    <span className="button-label">All Open Claims</span>
                    <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
                  </button>
                  {!isManagerWorkspace && nextPriorityClaim ? (
                    <button type="button" className="ghost-button button-with-icon" onClick={() => setActiveClaimId(nextPriorityClaim.id)}>
                      <span className="button-label">Next Claim</span>
                      <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
                    </button>
                  ) : null}
                  <button type="button" className={`ghost-button ${focusMode ? "active-toggle-button" : ""}`} onClick={() => setFocusMode((current) => !current)}>
                    {focusMode ? "Exit Focus Mode" : "Focus Mode"}
                  </button>
                </div>
              </div>
              {workspaceTab === "customization" ? (
                <div className="customize-embedded-shell">
                  <ChecklistCustomizationWizard
                    embedded
                    claim={activeClaim}
                    getManagerHint={(stepKey) => getStepHint(stepKey)}
                    getManagerSuggestion={(stepKey, itemKey) => getStepSuggestion(stepKey, itemKey)}
                    onClaimUpdated={() => void refreshClaims(activeClaim.id)}
                  />
                </div>
              ) : null}
              {workspaceTab === "claim-info" ? (
                <div className="card summary-card">
                  <div className="section-heading">
                    <div>
                      <strong>Available claim information</strong>
                      <div className="muted" style={{ marginTop: 6 }}>
                        Quick reference for all major file data currently available on this claim.
                      </div>
                    </div>
                  </div>
                  <div className="summary-grid">
                    <div>
                      <span className="muted">Named insured</span>
                      <strong>{activeClaim.insuredName}</strong>
                    </div>
                    <div>
                      <span className="muted">Assigned adjuster</span>
                      <strong>{activeClaim.assignedDisplayName ?? sessionDisplayName}</strong>
                    </div>
                    <div>
                      <span className="muted">Claim number</span>
                      <strong>{activeClaim.claimNumber}</strong>
                    </div>
                    <div>
                      <span className="muted">Policy number</span>
                      <strong>{activeClaim.policyNumber}</strong>
                    </div>
                    <div>
                      <span className="muted">Loss type</span>
                      <strong>{activeClaim.lossType.toUpperCase()}</strong>
                    </div>
                    <div>
                      <span className="muted">Policy type</span>
                      <strong>{activeClaim.policyType || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Status</span>
                      <strong>{activeClaim.status}</strong>
                    </div>
                    <div>
                      <span className="muted">Closure code</span>
                      <strong>{activeClaim.closureCode || "Open file"}</strong>
                    </div>
                    <div>
                      <span className="muted">Policy inception</span>
                      <strong>{activeClaim.policyInceptionDate || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Date of loss</span>
                      <strong>{activeClaim.lossDate || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Notice of loss</span>
                      <strong>{activeClaim.notificationDate || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Assignment date</span>
                      <strong>{activeClaim.assignmentDate || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Contact date</span>
                      <strong>{activeClaim.contactDate || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Inspection date</span>
                      <strong>{activeClaim.inspectionDate || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Payment date</span>
                      <strong>{activeClaim.paymentDate || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Stage override</span>
                      <strong>{activeClaim.claimStageOverride?.toUpperCase() || "None"}</strong>
                    </div>
                    <div>
                      <span className="muted">Phone</span>
                      <strong>{activeClaim.phone || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Email</span>
                      <strong>{activeClaim.email || "Not entered"}</strong>
                    </div>
                    <div className="full-span">
                      <span className="muted">Loss address</span>
                      <strong>{activeClaim.address || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Coverage A</span>
                      <strong>{activeClaim.limits.covA || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Coverage B</span>
                      <strong>{activeClaim.limits.covB || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Coverage C</span>
                      <strong>{activeClaim.limits.covC || "Not entered"}</strong>
                    </div>
                    <div>
                      <span className="muted">Coverage D</span>
                      <strong>{activeClaim.limits.covD || "Not entered"}</strong>
                    </div>
                    <div className="full-span">
                      <span className="muted">Loss summary</span>
                      <strong>{activeClaim.description || "Not entered"}</strong>
                    </div>
                    <div className="full-span">
                      <span className="muted">Insured concerns</span>
                      <strong>{activeClaim.concerns || "Not entered"}</strong>
                    </div>
                    <div className="full-span">
                      <span className="muted">Next action</span>
                      <strong>{activeClaim.nextAction || "Not entered"}</strong>
                    </div>
                  </div>
                </div>
              ) : null}
              {workspaceTab === "quick-photos" ? (
                <div className="card summary-card">
                  <div className="section-heading">
                    <div>
                      <strong>Quick photo review</strong>
                      <div className="muted" style={{ marginTop: 6 }}>
                        Photos marked for quick review in the studio appear here automatically.
                      </div>
                    </div>
                  </div>
                  <QuickPhotoReviewPanel
                    claim={activeClaim}
                    entries={activeClaimPhotoEntries.filter((entry) => entry.markedForQuickReview)}
                    deviceType={deviceType}
                  />
                </div>
              ) : null}
              {workspaceTab === "photo-studio" ? (
                <div className="card summary-card">
                  <div className="section-heading">
                    <div>
                      <strong>Photo Studio ready</strong>
                      <div className="muted" style={{ marginTop: 6 }}>
                        The claim-linked studio now has a dedicated scaffold for the incoming Figma workspace.
                      </div>
                    </div>
                  </div>
                  <PhotoStudioSystem claim={activeClaim} deviceType={deviceType} />
                </div>
              ) : null}
              {workspaceTab === "workflow" ? (
              <>
              {focusMode ? (
              <div className="card claim-focus-header-card">
                <div className="claim-focus-header-copy">
                  <span className="claim-focus-kicker">Focus mode</span>
                  <strong className="claim-focus-title">{activeClaim.insuredName}</strong>
                  <span className="claim-focus-subcopy">{activeClaim.claimNumber}</span>
                </div>
              </div>
              ) : (
              <div className={`card claim-command-card ${activeClaim.status === "closed" ? "closed-theme" : ""}`}>
                <div className="claim-command-orb" aria-hidden="true" />
                <div className="claim-command-header">
                  <div className="claim-command-copy">
                    <div className="claim-command-kicker-row">
                      <span className="claim-command-kicker">{isManagerWorkspace ? "Manager claim review" : "Live claim workspace"}</span>
                      <div className="claim-command-badges">
                        <span className={`metric-pill metric-pill-${activeClaim.status === "closed" ? "green" : activeClaim.status === "pending" ? "yellow" : "blue"}`}>
                          {activeClaim.status}
                        </span>
                        {claimFlag ? <span className={`metric-pill metric-pill-${claimFlag.color}`}>Level {claimFlag.level}</span> : null}
                        {activeClaim.underReview ? <span className="metric-pill metric-pill-red">Under review</span> : null}
                      </div>
                    </div>
                    <strong className="claim-command-title claim-name-with-flag">
                      {activeClaim.underReview ? <span className="review-triangle" aria-hidden="true">{"\u25B2"}</span> : null}
                      <span>{activeClaim.insuredName}</span>
                    </strong>
                    <div className="claim-command-subcopy">
                      {activeClaim.claimNumber} | {activeClaim.lossType.toUpperCase()} | Assigned to {activeClaim.assignedDisplayName ?? sessionDisplayName}
                    </div>
                    <div className="claim-command-progress-block">
                      <div className="claim-command-progress-meta">
                        <span>Overall progress</span>
                        <strong>{computeClaimProgress(activeClaim)}%</strong>
                      </div>
                      <div className="progress-track progress-track-hero">
                        <span style={{ width: `${computeClaimProgress(activeClaim)}%`, background: getProgressTone(computeClaimProgress(activeClaim)) }} />
                      </div>
                    </div>
                  </div>
                  <div className="claim-command-controls">
                    {!isManagerWorkspace ? <button type="button" className={`star-button ${activeClaim.starred ? "active" : ""}`} onClick={() => void handleToggleStar()}>{"\u2605"}</button> : null}
                    <button type="button" className="ghost-button" onClick={() => setSummaryCollapsed((current) => !current)}>
                      {summaryCollapsed ? "Expand details" : "Compress details"}
                    </button>
                  </div>
                </div>
                <div className="claim-command-grid">
                  <div className="claim-command-panel">
                    <div className="claim-command-panel-heading">
                      <strong>Relevant file view</strong>
                      <span>{nextOpenStep ? "Work the next checklist step first." : "Checklist is ready for closure review."}</span>
                    </div>
                    <div className="claim-command-stats">
                      <div className="claim-command-stat">
                        <span className="muted">Active step</span>
                        <strong>{nextOpenStep?.label || "Ready for close review"}</strong>
                      </div>
                      <div className="claim-command-stat">
                        <span className="muted">Next unchecked item</span>
                        <strong>{nextOpenItem?.label || "No open checklist items"}</strong>
                      </div>
                      <div className="claim-command-stat">
                        <span className="muted">Next action</span>
                        <strong>{activeClaim.nextAction || "No next action recorded"}</strong>
                      </div>
                      <div className="claim-command-stat">
                        <span className="muted">Notice of loss</span>
                        <strong>{activeClaim.notificationDate || "Pending"}</strong>
                      </div>
                      <div className="claim-command-stat">
                        <span className="muted">Date of loss</span>
                        <strong>{activeClaim.lossDate || "Pending"}</strong>
                      </div>
                      <div className="claim-command-stat">
                        <span className="muted">Policy</span>
                        <strong>{activeClaim.policyNumber || "Pending"}</strong>
                      </div>
                    </div>
                    {claimFlag ? (
                      <div className={`risk-badge ${claimFlag.color}`}>
                        Level {claimFlag.level}: {claimFlag.reason}
                      </div>
                    ) : null}
                  </div>
                  <div className="claim-command-panel claim-command-panel-actions">
                    <div className="claim-command-panel-heading">
                      <strong>{isManagerWorkspace ? "Manager controls" : "Main actions"}</strong>
                      <span>{isManagerWorkspace ? "Flag the file for manager follow-up." : "Handle the main file milestones without leaving the page."}</span>
                    </div>
                    <div className="claim-inline-edit-row claim-inline-edit-row-hero">
                      <label>
                        <span className="muted">Status</span>
                        <select value={activeClaim.status} onChange={(event) => void handleStatusChange(event.target.value as ClaimRecord["status"])}>
                          <option value="open">Open</option>
                          <option value="pending">Pending</option>
                          <option value="closed">Closed</option>
                        </select>
                      </label>
                    </div>
                    {!isManagerWorkspace ? (
                      <div className="claim-actions-grid claim-actions-grid-hero">
                        <button type="button" className={`claim-action-tile ${activeClaim.contactDate ? "done" : "ready"}`} onClick={() => void handleMarkContacted()}>
                          <span className="claim-action-tile-title">{activeClaim.contactDate ? "Contact Logged" : "Mark Contacted"}</span>
                          <span className="claim-action-tile-subcopy">{activeClaim.contactDate || "Save the first live conversation."}</span>
                        </button>
                        <button type="button" className={`claim-action-tile ${activeClaim.inspectionDate ? "done" : "ready"}`} onClick={() => void handleMarkInspectionCompleted()}>
                          <span className="claim-action-tile-title">{activeClaim.inspectionDate ? "Inspection Logged" : "Inspection Completed"}</span>
                          <span className="claim-action-tile-subcopy">{activeClaim.inspectionDate || "Move the claim into post-inspection handling."}</span>
                        </button>
                        <button type="button" className={`claim-action-tile ${activeClaim.paymentDate ? "done" : "ready"}`} onClick={() => void handleMarkPaymentMade()}>
                          <span className="claim-action-tile-title">{activeClaim.paymentDate ? "Payment Logged" : "Payment Made"}</span>
                          <span className="claim-action-tile-subcopy">{activeClaim.paymentDate || "Record the payment event on the file."}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="claim-actions-grid claim-actions-grid-manager">
                        <button type="button" className={`claim-action-tile ${activeClaim.underReview ? "done review-tone" : "ready review-tone"}`} onClick={() => void handleToggleUnderReview()}>
                          <span className="claim-action-tile-title">{activeClaim.underReview ? "Under Review" : "Mark Under Review"}</span>
                          <span className="claim-action-tile-subcopy">
                            {activeClaim.underReview ? "This file is already flagged for review." : "Flag this file for coaching or manager follow-up."}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="milestone-row claim-command-milestones">
                  <div className={`milestone ${activeClaim.contactDate ? "active" : ""}`}>
                    <span className="milestone-label">Contacted</span>
                    <span className="milestone-date">{activeClaim.contactDate || "Pending"}</span>
                  </div>
                  <div className={`milestone ${activeClaim.inspectionDate ? "active" : ""}`}>
                    <span className="milestone-label">Inspected</span>
                    <span className="milestone-date">{activeClaim.inspectionDate || "Pending"}</span>
                  </div>
                  <div className={`milestone ${activeClaim.paymentDate ? "active" : ""}`}>
                    <span className="milestone-label">Paid</span>
                    <span className="milestone-date">{activeClaim.paymentDate || "Pending"}</span>
                  </div>
                </div>
                {!summaryCollapsed ? (
                  <div className="claim-command-detail-grid">
                    <div><span className="muted">Policy inception</span><strong>{activeClaim.policyInceptionDate || "Pending"}</strong></div>
                    <div><span className="muted">Policy type</span><strong>{activeClaim.policyType || "Pending"}</strong></div>
                    <div><span className="muted">Closure</span><strong>{activeClaim.closureCode || "Open file"}</strong></div>
                    <div><span className="muted">Stage override</span><strong>{activeClaim.claimStageOverride || "Auto"}</strong></div>
                    <div><span className="muted">Phone</span><strong>{activeClaim.phone || "Pending"}</strong></div>
                    <div><span className="muted">Email</span><strong>{activeClaim.email || "Pending"}</strong></div>
                    <div className="full-span"><span className="muted">Loss location</span><strong>{activeClaim.address || "Pending"}</strong></div>
                    <div className="full-span"><span className="muted">Pinned concern</span><strong>{activeClaim.concerns || "No concern recorded"}</strong></div>
                    <div className="full-span"><span className="muted">Loss summary</span><strong>{activeClaim.description || "Pending description"}</strong></div>
                  </div>
                ) : null}
              </div>
              )}
              {!focusMode && !summaryCollapsed ? (
              <div className="card workflow-focus-card">
                <div className="section-heading">
                  <div>
                    <strong>Current focus</strong>
                    <div className="muted" style={{ marginTop: 6 }}>
                      {nextOpenStep ? `Move the file through ${nextOpenStep.label} before switching contexts.` : "All checklist steps are complete. Review notes, actions, and closure readiness."}
                    </div>
                  </div>
                  <span className="workflow-focus-progress">{computeClaimProgress(activeClaim)}%</span>
                </div>
                <div className="workflow-focus-grid">
                  <div>
                    <span className="muted">Active step</span>
                    <strong>{nextOpenStep?.label || "Ready for close review"}</strong>
                  </div>
                  <div>
                    <span className="muted">Next unchecked item</span>
                    <strong>{nextOpenItem?.label || "No open checklist items"}</strong>
                  </div>
                  <div>
                    <span className="muted">Next action</span>
                    <strong>{activeClaim.nextAction || "No next action recorded"}</strong>
                  </div>
                </div>
              </div>
              ) : null}

              {!focusMode && !summaryCollapsed ? (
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
                <div className="claim-summary-chip-row">
                  <span className="claims-browser-utility-chip">Assigned: {activeClaim.assignedDisplayName ?? sessionDisplayName}</span>
                  <span className="claims-browser-utility-chip">User: {sessionUserId}</span>
                  {activeClaim.underReview ? <span className="claims-browser-utility-chip">Under review</span> : null}
                </div>
                {evaluateClaimFlag(activeClaim) ? (
                  <div className={`risk-badge ${evaluateClaimFlag(activeClaim)?.color}`}>
                    Level {evaluateClaimFlag(activeClaim)?.level}: {evaluateClaimFlag(activeClaim)?.reason}
                  </div>
                ) : null}
                <div className="claim-inline-edit-row">
                  <label>
                    <span className="muted">Status</span>
                    <select value={activeClaim.status} onChange={(event) => void handleStatusChange(event.target.value as ClaimRecord["status"])}>
                      <option value="open">Open</option>
                      <option value="pending">Pending</option>
                      <option value="closed">Closed</option>
                    </select>
                  </label>
                </div>
                <div className="progress-track" style={{ marginTop: 12 }}>
                  <span style={{ width: `${computeClaimProgress(activeClaim)}%`, background: getProgressTone(computeClaimProgress(activeClaim)) }} />
                </div>
                {!summaryCollapsed ? (
                  <div className="summary-grid">
                    <div><span className="muted">Policy</span><strong>{activeClaim.policyNumber}</strong></div>
                    <div><span className="muted">Policy inception</span><strong>{activeClaim.policyInceptionDate || "Pending"}</strong></div>
                    <div><span className="muted">Loss type</span><strong>{activeClaim.lossType.toUpperCase()}</strong></div>
                    <div><span className="muted">Policy type</span><strong>{activeClaim.policyType || "Pending"}</strong></div>
                    <div><span className="muted">Status</span><strong>{activeClaim.status}</strong></div>
                    <div><span className="muted">Closure</span><strong>{activeClaim.closureCode || "Open file"}</strong></div>
                    <div><span className="muted">Adjuster</span><strong>{activeClaim.assignedDisplayName || "Not assigned"}</strong></div>
                    <div><span className="muted">Adjuster ID</span><strong>{activeClaim.assignedUserId || "Not assigned"}</strong></div>
                    <div><span className="muted">Phone</span><strong>{activeClaim.phone || "Pending"}</strong></div>
                    <div><span className="muted">Email</span><strong>{activeClaim.email || "Pending"}</strong></div>
                    <div className="full-span"><span className="muted">Loss location</span><strong>{activeClaim.address || "Pending"}</strong></div>
                    <div><span className="muted">Date of loss</span><strong>{activeClaim.lossDate || "Pending"}</strong></div>
                    <div><span className="muted">Notice of loss</span><strong>{activeClaim.notificationDate || "Pending"}</strong></div>
                    <div><span className="muted">Assigned</span><strong>{activeClaim.assignmentDate || "Pending"}</strong></div>
                    <div><span className="muted">Stage override</span><strong>{activeClaim.claimStageOverride || "Auto"}</strong></div>
                    <div><span className="muted">Next action</span><strong>{activeClaim.nextAction}</strong></div>
                    <div><span className="muted">Pinned concern</span><strong>{activeClaim.concerns}</strong></div>
                    <div className="full-span"><span className="muted">Loss summary</span><strong>{activeClaim.description || "Pending description"}</strong></div>
                  </div>
                ) : null}
              </div>
              ) : null}

              {!focusMode && !isManagerWorkspace ? (
              <div className="card claim-actions-card">
                <div className="section-heading">
                  <div>
                    <strong>Secondary claim actions</strong>
                    <div className="muted" style={{ marginTop: 6 }}>
                      Use these supporting controls after the main workbench actions above.
                    </div>
                  </div>
                  <span className="claims-browser-count">Support controls</span>
                </div>
                <div className="claim-actions-secondary">
                  <button type="button" className="ghost-button button-with-icon" onClick={() => void handleStatusChange("closed")}><span className="button-label">Close Claim</span></button>
                  <button type="button" className="danger-button button-with-icon" onClick={() => void handleDeleteClaim()}><span className="button-label">Delete Claim</span><span className="button-icon trailing" aria-hidden="true">!</span></button>
                </div>
              </div>
              ) : null}

              {!focusMode ? (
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
                        {!isManagerWorkspace ? <button type="button" className="danger-button button-with-icon" onClick={() => void handleDeletePinned(note.id)}><span className="button-label">Delete</span></button> : null}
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
                              <button type="button" className="danger-button button-with-icon" onClick={() => void handleDeleteAction(item.id)}><span className="button-label">Delete</span></button>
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
              ) : null}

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
                          <div className="claims-step-heading-actions">
                            {shouldUsePhotoStudioShortcut(step.label) && !isManagerWorkspace ? (
                              <button
                                type="button"
                                className="primary-button claims-step-photo-button"
                                onClick={() => openClaimPhotoEditor(step.label, "claims-checklist")}
                              >
                                Photo Studio
                              </button>
                            ) : null}
                            <span className="muted">{stepProgress}%</span>
                          </div>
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
                                onClick={() => void handleChecklistItemPress(step.key, item.key, step.label, item.label)}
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

              <>
              <div className="card">
                <div className="section-heading">
                  <strong>Generated File Note</strong>
                  <div className="action-strip">
                      <button type="button" className="ghost-button button-with-icon" onClick={() => void handleGenerateNote()}>
                        <span className="button-label">Generate File Note</span>
                        <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
                      </button>
                    <button
                      type="button"
                      className="ghost-button button-with-icon"
                      onClick={() => void polishFileNote(generatedNote).then(setPolishedNote)}
                      disabled={!generatedNote}
                    >
                      <span className="button-label">AI Polish Note</span>
                      <span className="button-icon trailing" aria-hidden="true">{"\u2192"}</span>
                    </button>
                  </div>
                </div>
                <pre className="note-preview">{generatedNote || "Click Generate File Note to populate this section."}</pre>
                {polishedNote ? <pre className="note-preview">{polishedNote}</pre> : null}
              </div>
              {!isManagerWorkspace ? (
                <div className={`card claim-complete-card ${focusMode ? "focus-mode-card" : ""} ${activeClaim.status === "closed" ? "completed" : ""} ${completionCelebrating ? "celebrating" : ""}`}>
                  {completionCelebrating ? (
                    <div className="claim-complete-confetti" aria-hidden="true">
                      {Array.from({ length: 14 }).map((_, index) => (
                        <span key={`confetti-${index}`} style={{ ["--confetti-index" as never]: index } as CSSProperties} />
                      ))}
                    </div>
                  ) : null}
                  <div className="claim-complete-copy">
                    <strong>{activeClaim.status === "closed" ? "Claim completed" : "Ready to complete this claim?"}</strong>
                    <span className="muted">
                      {activeClaim.status === "closed"
                        ? "This file is already closed and sitting in closed claims. Nice work getting it across the line."
                        : "Use this finish action once contact, inspection, payment, notes, and checklist work are wrapped."}
                    </span>
                  </div>
                  <div className="claim-complete-actions">
                    <button
                      type="button"
                      className={`claim-complete-button ${activeClaim.status === "closed" ? "done" : ""}`}
                      onClick={() => void handleCelebrateClaimCompletion()}
                      disabled={activeClaim.status === "closed"}
                    >
                      <span className="claim-complete-button-label">{activeClaim.status === "closed" ? "Completed" : "Complete Claim"}</span>
                      <span className="claim-complete-button-subcopy">
                        {activeClaim.status === "closed" ? "Closed file" : "Close file with celebration"}
                      </span>
                    </button>
                  </div>
                </div>
              ) : null}
              </>
              </>
              ) : null}
            </div>
          ) : (
            <div className="card">No claim selected.</div>
          )}
        </div>
      </div>
      {!isManagerWorkspace && activeClaim ? (
        <div className="claims-mobile-action-dock" aria-label="Mobile claim actions">
          <button type="button" className="ghost-button claims-mobile-action" onClick={() => void handleGenerateNote()}>
            Generate File Note
          </button>
          <button
            type="button"
            className={`claim-complete-button claims-mobile-complete-button ${activeClaim.status === "closed" ? "done" : ""}`}
            onClick={() => void handleCelebrateClaimCompletion()}
            disabled={activeClaim.status === "closed"}
          >
            <span className="claim-complete-button-label">{activeClaim.status === "closed" ? "Completed" : "Complete Claim"}</span>
            <span className="claim-complete-button-subcopy">{activeClaim.status === "closed" ? "Closed file" : "Close with celebration"}</span>
          </button>
        </div>
      ) : null}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </section>
  );
}
