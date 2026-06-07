import type { DeviceType } from "../../lib/useDeviceType";
import type { ClaimPhotoEntry } from "../../services/claimPhotos";

interface PhotoWorkspaceClaimSummary {
  id: string;
  claimNumber?: string;
  insuredName?: string;
}

interface PhotoWorkspaceScaffoldProps {
  title: string;
  subtitle: string;
  description: string;
  deviceType: DeviceType;
  entries: ClaimPhotoEntry[];
  claim?: PhotoWorkspaceClaimSummary | null;
  scopeLabel: string;
}

function countSources(entries: ClaimPhotoEntry[]) {
  return entries.reduce(
    (totals, entry) => {
      totals[entry.source] += 1;
      return totals;
    },
    { camera: 0, library: 0, files: 0 },
  );
}

export function PhotoWorkspaceScaffold({
  title,
  subtitle,
  description,
  deviceType,
  entries,
  claim,
  scopeLabel,
}: PhotoWorkspaceScaffoldProps) {
  const quickReviewCount = entries.filter((entry) => entry.markedForQuickReview).length;
  const sourceTotals = countSources(entries);
  const latestEntry = entries[0];
  const isPhone = deviceType === "phone";

  return (
    <div className={`photo-workspace-shell ${isPhone ? "is-phone" : "is-desktop"}`}>
      <section className="photo-workspace-hero">
        <div className="photo-workspace-hero-copy">
          <span>{scopeLabel}</span>
          <strong>{title}</strong>
          <p>{description}</p>
        </div>
        <div className="photo-workspace-hero-meta">
          <div className="photo-workspace-stat">
            <span>Total photos</span>
            <strong>{entries.length}</strong>
          </div>
          <div className="photo-workspace-stat">
            <span>Quick review</span>
            <strong>{quickReviewCount}</strong>
          </div>
          <div className="photo-workspace-stat">
            <span>Latest intake</span>
            <strong>{latestEntry ? latestEntry.stepLabel : "Waiting for first batch"}</strong>
          </div>
        </div>
      </section>

      <section className="photo-workspace-context-grid">
        <article className="photo-workspace-card">
          <span className="photo-workspace-card-label">Claim context</span>
          <strong>{claim?.claimNumber ? `Claim ${claim.claimNumber}` : "No claim selected yet"}</strong>
          <p>{claim?.insuredName ? `${claim.insuredName} is currently active in this workspace.` : "Open a claim or pass a claim id into the route to bind this workspace to live photo data."}</p>
        </article>
        <article className="photo-workspace-card">
          <span className="photo-workspace-card-label">Source mix</span>
          <strong>{sourceTotals.camera} camera · {sourceTotals.library} library · {sourceTotals.files} files</strong>
          <p>These counts already come from the existing claim photo storage so the scaffold stays aligned with the current app model.</p>
        </article>
      </section>

      <section className="photo-figma-stage">
        <div className="photo-figma-stage-head">
          <div>
            <span className="photo-workspace-card-label">Figma insertion zone</span>
            <strong>{subtitle}</strong>
          </div>
          <span className="photo-figma-stage-chip">Ready for generated React markup</span>
        </div>
        <p className="photo-figma-stage-copy">
          This container is the handoff point for the Figma-generated UI. Replace this section or nest the generated layout here so the route and claim wiring stay intact.
        </p>
        <div className="photo-figma-stage-canvas">
          {/* Figma-generated quick photos or photo studio UI should be placed in this canvas. */}
          <div className="photo-figma-stage-placeholder">
            <strong>Drop the Figma component tree here</strong>
            <span>Keep the surrounding scaffold if you want the existing route, claim context, and photo counts to stay available during the redesign.</span>
          </div>
        </div>
      </section>

      <section className="photo-workspace-reference-grid">
        <article className="photo-workspace-card">
          <span className="photo-workspace-card-label">Suggested areas</span>
          <strong>Upload rail, gallery, inspector, notes</strong>
          <p>Those are the safest slices to map from Figma into this workspace without changing the data plumbing first.</p>
        </article>
        <article className="photo-workspace-card">
          <span className="photo-workspace-card-label">Current state</span>
          <strong>{entries.length ? "Live seeded data available" : "No photo entries stored yet"}</strong>
          <p>{entries.length ? "Use the existing seeded entries to style list states, selection states, and empty-state transitions." : "You can still build the layout now and wire upload actions after the design pass lands."}</p>
        </article>
      </section>
    </div>
  );
}
