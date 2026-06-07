import { useEffect, useState } from "react";
import type { ClaimRecord } from "../../../../shared/src";
import { PageIntro } from "../../components/PageIntro";
import { emptyDeletedClaims, getDeletedClaims, permanentlyDeleteStoredClaim, restoreStoredClaim } from "../../services/api";

export function DeletedClaimsPage() {
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [message, setMessage] = useState("");

  async function refreshDeletedClaims() {
    setClaims(await getDeletedClaims());
  }

  useEffect(() => {
    void refreshDeletedClaims();
  }, []);

  async function handleRestore(claimId: string) {
    await restoreStoredClaim(claimId);
    await refreshDeletedClaims();
    setMessage("Deleted claim restored to open inventory.");
  }

  async function handleDelete(claimId: string) {
    if (!window.confirm("Permanently delete this claim from deleted claims?")) {
      return;
    }
    await permanentlyDeleteStoredClaim(claimId);
    await refreshDeletedClaims();
    setMessage("Deleted claim removed permanently.");
  }

  async function handleEmptyDeleted() {
    if (!window.confirm("Empty all deleted claims? This permanently removes them.")) {
      return;
    }
    const removed = await emptyDeletedClaims();
    await refreshDeletedClaims();
    setMessage(`Removed ${removed} deleted claim(s).`);
  }

  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Deleted Claims"
        title="Deleted Claims Vault"
        description="Access deleted claims, restore them to active inventory, or permanently clear them from the system."
      />
      <div className="panel">
        <div className="section-heading">
          <div>
            <h3 style={{ margin: 0 }}>Deleted claims</h3>
            <div className="muted" style={{ marginTop: 6 }}>{claims.length} deleted claim(s) currently retained</div>
          </div>
          <button type="button" className="ghost-button" onClick={() => void handleEmptyDeleted()}>
            Empty Deleted Claims
          </button>
        </div>
        {message ? <div className="success-box">{message}</div> : null}
        <div className="list" style={{ marginTop: 14 }}>
          {claims.map((claim) => (
            <div key={claim.id} className="history-row prominent-row">
              <div className="action-item-copy">
                <strong>{claim.insuredName}</strong>
                <div className="muted">{claim.claimNumber}</div>
                <div className="muted">Deleted {claim.deletedAt?.slice(0, 10) || "Unknown date"}</div>
              </div>
              <div className="action-strip">
                <button type="button" className="ghost-button" onClick={() => void handleRestore(claim.id)}>
                  Restore
                </button>
                <button type="button" className="ghost-button" onClick={() => void handleDelete(claim.id)}>
                  Delete Permanently
                </button>
              </div>
            </div>
          ))}
          {claims.length === 0 ? <div className="card">No deleted claims are currently stored.</div> : null}
        </div>
      </div>
    </section>
  );
}
