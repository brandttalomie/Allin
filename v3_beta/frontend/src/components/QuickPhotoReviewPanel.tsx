import { useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, FileText, Image as ImageIcon, MessageSquare, Star, AlertCircle, CheckCheck, List } from "lucide-react";
import type { ClaimRecord } from "../../../shared/src";
import type { DeviceType } from "../lib/useDeviceType";
import type { ClaimPhotoEntry } from "../services/claimPhotos";

interface QuickPhotoReviewPanelProps {
  claim: ClaimRecord | null;
  entries: ClaimPhotoEntry[];
  deviceType?: DeviceType;
}

type QuickReviewLayout = "1x1" | "2x2" | "4x4";

function photoFallback(title: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#eef3fb"/><stop offset="100%" stop-color="#d6e1f2"/></linearGradient></defs><rect width="1200" height="900" fill="url(#g)"/><rect x="56" y="56" width="1088" height="788" rx="34" fill="#f8fbff" stroke="#2557a7" stroke-opacity="0.12" stroke-width="8"/><path d="M214 584 L398 364 L568 488 L744 290 L962 544" fill="none" stroke="#7a879d" stroke-opacity="0.35" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/><circle cx="290" cy="286" r="42" fill="#7a879d" fill-opacity="0.2"/><rect x="286" y="248" width="420" height="308" rx="30" fill="none" stroke="#7a879d" stroke-opacity="0.44" stroke-width="22"/><text x="96" y="748" font-family="Segoe UI, Arial, sans-serif" font-size="54" font-weight="700" fill="#16233b">${title}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function getPhotoSrc(photo: ClaimPhotoEntry) {
  return photo.markupData || photo.previewSrc || photoFallback(photo.title || photo.name);
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function getColorLabel(entry: ClaimPhotoEntry) {
  if (entry.colorCode === "covered") return "Covered Damage";
  if (entry.colorCode === "overview") return "Overview";
  if (entry.colorCode === "excluded") return "Excluded";
  return "No Category";
}

function getStatusLabel(entry: ClaimPhotoEntry) {
  if (entry.managerStatus === "approved") return "Approved";
  if (entry.managerStatus === "needs-changes") return "Needs Changes";
  if (entry.managerStatus === "reviewed") return "Reviewed";
  return "Pending";
}

function getStatusIcon(entry: ClaimPhotoEntry) {
  if (entry.managerStatus === "approved") return <CheckCircle2 size={16} />;
  if (entry.managerStatus === "needs-changes") return <AlertCircle size={16} />;
  if (entry.managerStatus === "reviewed") return <CheckCheck size={16} />;
  return null;
}

export function QuickPhotoReviewPanel({ claim, entries, deviceType = "desktop" }: QuickPhotoReviewPanelProps) {
  const [layout, setLayout] = useState<QuickReviewLayout>("1x1");

  if (!claim) {
    return (
      <div className="quick-photo-review-empty">
        <ImageIcon size={26} />
        <strong>Open a claim to review quick photos</strong>
        <span>This queue fills with photos marked for quick review inside the studio.</span>
      </div>
    );
  }

  if (!entries.length) {
    return (
      <div className={`quick-photo-review-shell ${deviceType === "phone" ? "is-phone" : ""}`}>
        <div className="quick-photo-review-empty">
          <Star size={26} />
          <strong>No quick-review photos yet</strong>
          <span>Mark photos for quick review in {claim.insuredName}&apos;s studio and they will appear here automatically.</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`quick-photo-review-shell ${deviceType === "phone" ? "is-phone" : ""}`}>
      <div className="quick-photo-review-toolbar">
        <div className="quick-photo-review-toolbar-copy">
          <strong>Quick Review Queue</strong>
          <span>{entries.length} marked photo{entries.length === 1 ? "" : "s"}</span>
        </div>
        <div className="quick-photo-review-layout-toggle">
          <button type="button" className={layout === "1x1" ? "active" : ""} onClick={() => setLayout("1x1")} aria-label="Single column quick review">
            <List size={14} />
          </button>
          <button type="button" className={layout === "2x2" ? "active" : ""} onClick={() => setLayout("2x2")}>2x2</button>
          <button type="button" className={layout === "4x4" ? "active" : ""} onClick={() => setLayout("4x4")}>4x4</button>
        </div>
      </div>

      <div className={`quick-photo-review-list layout-${layout}`}>
        {entries.map((entry, index) => {
          const latestFeedback = entry.managerNotes?.[entry.managerNotes.length - 1];
          return (
            <motion.article
              key={entry.id}
              className={`quick-photo-review-card ${entry.colorCode ? `accent-${entry.colorCode}` : ""} ${entry.managerStatus === "approved" ? "is-approved" : ""} is-${layout.replace("x", "-")}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04, type: "spring", stiffness: 260, damping: 26 }}
            >
              <div className="quick-photo-review-image-wrap">
                <img src={getPhotoSrc(entry)} alt={entry.title || entry.name} className="quick-photo-review-image" />
                {entry.managerStatus ? (
                  <div className={`quick-photo-review-status ${entry.managerStatus}`}>
                    {getStatusIcon(entry)}
                    <span>{getStatusLabel(entry)}</span>
                  </div>
                ) : null}
                {entry.markedForQuickReview ? (
                  <div className="quick-photo-review-star">
                    <Star size={22} />
                  </div>
                ) : null}
              </div>

              <div className="quick-photo-review-content">
                <div className="quick-photo-review-head">
                  <div className="quick-photo-review-title-block">
                    <h3>{entry.title || `Photo #${index + 1}`}</h3>
                    <p>{formatTimestamp(entry.addedAt)} • {entry.uploaderName || claim.assignedDisplayName || "ALLin Adjuster"}</p>
                  </div>
                  <span className={`quick-photo-review-chip ${entry.colorCode ?? "none"}`}>{getColorLabel(entry)}</span>
                </div>

                <div className="quick-photo-review-group">
                  <span>{entry.groupTitle || entry.stepLabel || "Photo Group"}</span>
                </div>

                <section className="quick-photo-review-section">
                  <div className="quick-photo-review-section-title">
                    <FileText size={15} />
                    <strong>Adjuster Notes</strong>
                  </div>
                  <div className="quick-photo-review-note-box">
                    {entry.note || entry.caption || "No adjuster notes added yet."}
                  </div>
                </section>

                {latestFeedback ? (
                  <section className="quick-photo-review-section">
                    <div className="quick-photo-review-section-title manager">
                      <MessageSquare size={15} />
                      <strong>Manager Feedback ({entry.managerNotes?.length ?? 0})</strong>
                    </div>
                    <div className={`quick-photo-review-feedback ${latestFeedback.status ?? "neutral"}`}>
                      <div className="quick-photo-review-feedback-meta">
                        <strong>{latestFeedback.authorName}</strong>
                        <span>• {latestFeedback.timestamp}</span>
                      </div>
                      <p>{latestFeedback.content}</p>
                    </div>
                  </section>
                ) : null}
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}

export default QuickPhotoReviewPanel;
