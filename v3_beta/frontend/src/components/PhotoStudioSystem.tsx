import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type MouseEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Bell, Camera, CheckCheck, CheckCircle2, Download, GripVertical, Image as ImageIcon, List, Mic, Pencil, Printer, Redo, Save, Send, Star, Trash2, Undo, Upload, User, X } from "lucide-react";
import type { ClaimRecord } from "../../../shared/src";
import type { DeviceType } from "../lib/useDeviceType";
import { appendClaimPhotoEntries, getClaimPhotoEntries, reorderClaimPhotoEntries, saveClaimPhotoEntries, updateClaimPhotoEntry, type ClaimPhotoColorCode, type ClaimPhotoEntry, type ClaimPhotoManagerNote, type ClaimPhotoManagerNoteStatus } from "../services/claimPhotos";
import { getWorkspaceSession } from "../services/session";

type GalleryLayout = "list" | "2x2" | "4x4";
type StudioTab = "info" | "actions" | "manager";
type FilterView = "all" | "adjuster" | "manager";

interface PhotoStudioSystemProps {
  claim: ClaimRecord | null;
  deviceType?: DeviceType;
}

const colorCategories: Array<{ id: ClaimPhotoColorCode; name: string; accent: string }> = [
  { id: "covered", name: "Covered Damage", accent: "covered" },
  { id: "overview", name: "Overview", accent: "overview" },
  { id: "excluded", name: "Excluded", accent: "excluded" },
];

function readThemeMode() {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "night";
}

function photoFallback(title: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#dae7ff"/><stop offset="100%" stop-color="#b8ccf5"/></linearGradient></defs><rect width="1200" height="900" fill="url(#g)"/><rect x="54" y="54" width="1092" height="792" rx="34" fill="#f8fbff" stroke="#2557a7" stroke-opacity="0.18" stroke-width="8"/><rect x="96" y="96" width="1008" height="532" rx="28" fill="#d9e6f7"/><path d="M148 492 L334 302 L496 412 L696 242 L956 500" fill="none" stroke="#2557a7" stroke-opacity="0.42" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/><circle cx="184" cy="178" r="34" fill="#2557a7" fill-opacity="0.16"/><text x="96" y="706" font-family="Segoe UI, Arial, sans-serif" font-size="58" font-weight="700" fill="#12223a">${title}</text><text x="96" y="766" font-family="Segoe UI, Arial, sans-serif" font-size="30" fill="#59677f">ALLin Photo Studio</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function getPhotoSrc(photo: ClaimPhotoEntry) {
  return photo.markupData || photo.previewSrc || photoFallback(photo.title || photo.name);
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

async function readFile(file: File) {
  if (!file.type.startsWith("image/")) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  return await new Promise<string>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      try {
        const maxDimension = 1800;
        const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
        const width = Math.max(1, Math.round((image.naturalWidth || 1) * scale));
        const height = Math.max(1, Math.round((image.naturalHeight || 1) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Unable to optimize image");
        }
        context.drawImage(image, 0, 0, width, height);
        const optimized = canvas.toDataURL("image/jpeg", 0.82);
        URL.revokeObjectURL(objectUrl);
        resolve(optimized);
      } catch (error) {
        URL.revokeObjectURL(objectUrl);
        reject(error);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Unable to read ${file.name}`));
    };
    image.src = objectUrl;
  });
}

function isPhotoFile(file: File) {
  if (file.type.startsWith("image/")) return true;
  return /\.(png|jpe?g|webp|bmp|gif|heic|heif)$/i.test(file.name);
}

export function PhotoStudioSystem({ claim, deviceType = "desktop" }: PhotoStudioSystemProps) {
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const [photos, setPhotos] = useState<ClaimPhotoEntry[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [lightboxId, setLightboxId] = useState("");
  const [layout, setLayout] = useState<GalleryLayout>("list");
  const [tab, setTab] = useState<StudioTab>("info");
  const [filter, setFilter] = useState<FilterView>("all");
  const [draggedId, setDraggedId] = useState("");
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [markupMode, setMarkupMode] = useState(false);
  const [printMode, setPrintMode] = useState(false);
  const [appNightMode, setAppNightMode] = useState(readThemeMode());
  const [lastImportCount, setLastImportCount] = useState(0);
  const nightMode = appNightMode;

  useEffect(() => {
    if (!claim?.id) {
      setPhotos([]);
      setSelectedId("");
      return;
    }
    const next = getClaimPhotoEntries(claim.id);
    setPhotos(next);
    setSelectedId((current) => next.some((photo) => photo.id === current) ? current : (next[0]?.id ?? ""));
  }, [claim?.id]);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const observer = new MutationObserver(() => setAppNightMode(readThemeMode()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  const selectedPhoto = useMemo(() => photos.find((photo) => photo.id === selectedId) ?? null, [photos, selectedId]);
  const selectedIndex = selectedPhoto ? photos.findIndex((photo) => photo.id === selectedPhoto.id) + 1 : 0;
  const lightboxPhoto = useMemo(() => photos.find((photo) => photo.id === lightboxId) ?? null, [photos, lightboxId]);
  const filteredPhotos = useMemo(() => {
    if (filter === "adjuster") return photos.filter((photo) => photo.markedForQuickReview);
    if (filter === "manager") return photos.filter((photo) => (photo.managerNotes?.length ?? 0) > 0);
    return photos;
  }, [filter, photos]);
  const unreadCount = photos.filter((photo) => photo.hasUnreadFeedback).length;

  useEffect(() => {
    if (!selectedPhoto || tab !== "manager" || !selectedPhoto.hasUnreadFeedback || !claim?.id) return;
    setPhotos(updateClaimPhotoEntry(claim.id, selectedPhoto.id, { hasUnreadFeedback: false }));
  }, [claim?.id, selectedPhoto, tab]);

  function updatePhoto(photoId: string, updates: Partial<ClaimPhotoEntry>) {
    if (!claim?.id) return;
    setPhotos(updateClaimPhotoEntry(claim.id, photoId, updates));
  }

  function deletePhoto(photoId: string) {
    if (!claim?.id) return;
    const next = photos
      .filter((photo) => photo.id !== photoId)
      .map((photo, index) => ({ ...photo, order: index }));
    setPhotos(next);
    setSelectedId(next[0]?.id ?? "");
    saveClaimPhotoEntries(claim.id, next);
  }

  function handleDeleteSelected() {
    if (!selectedPhoto) return;
    const confirmed = window.confirm(`Delete "${selectedPhoto.title || selectedPhoto.name}" from this claim?`);
    if (!confirmed) return;
    deletePhoto(selectedPhoto.id);
  }

  async function importFiles(event: ChangeEvent<HTMLInputElement>, source: ClaimPhotoEntry["source"]) {
    if (!claim?.id || !event.target.files?.length) return;
    const session = getWorkspaceSession();
    const selectedFiles = Array.from(event.target.files).filter(isPhotoFile);
    const uploads = await Promise.all(selectedFiles.map(async (file) => ({
      name: file.name,
      source,
      stepLabel: "Photo Studio Upload",
      previewSrc: await readFile(file).catch(() => photoFallback(file.name.replace(/\.[^.]+$/, ""))),
      title: file.name.replace(/\.[^.]+$/, ""),
      caption: `Imported from ${source}`,
      note: "",
      uploaderName: session.displayName,
    })));
    if (!uploads.length) {
      event.target.value = "";
      return;
    }
    try {
      const next = appendClaimPhotoEntries(claim.id, uploads);
      setPhotos(next);
      setSelectedId(next[next.length - 1]?.id ?? "");
      setLastImportCount(uploads.length);
    } catch (error) {
      console.error("Photo import failed", error);
      window.alert("Photo import ran out of local storage space. I compressed the upload path for future imports, but please try smaller batches if this claim already has large photos saved.");
    }
    event.target.value = "";
  }

  function handlePhotoClick(photo: ClaimPhotoEntry, event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 2) {
      setLightboxId(photo.id);
      setMarkupMode(false);
      return;
    }
    setSelectedId(photo.id);
  }

  function handleDrop(index: number) {
    if (!claim?.id || !draggedId) return;
    const fromIndex = filteredPhotos.findIndex((photo) => photo.id === draggedId);
    if (fromIndex < 0 || fromIndex === index) {
      setDraggedId("");
      setDropIndex(null);
      return;
    }
    const nextVisible = [...filteredPhotos];
    const [moved] = nextVisible.splice(fromIndex, 1);
    nextVisible.splice(index, 0, moved);
    const orderedIds = nextVisible.map((photo) => photo.id);
    const remainingIds = photos.filter((photo) => !orderedIds.includes(photo.id)).map((photo) => photo.id);
    setPhotos(reorderClaimPhotoEntries(claim.id, [...orderedIds, ...remainingIds]));
    setDraggedId("");
    setDropIndex(null);
  }

  if (!claim) {
    return <div className="photo-studio-empty"><ImageIcon size={28} /><strong>Open a claim to use Photo Studio</strong><span>This workspace becomes active when a claim is selected.</span></div>;
  }

  if (printMode) {
    return <PrintReport claim={claim} photos={photos} onClose={() => setPrintMode(false)} />;
  }

  return (
    <div className={`photo-studio-system ${nightMode ? "is-night" : "is-day"} ${deviceType === "phone" ? "is-phone" : ""}`}>
      <div className="photo-studio-header">
        <div>
          <span className="photo-studio-kicker">Claim-linked workspace</span>
          <h2>{claim.insuredName}</h2>
          <p>{claim.claimNumber} | Photo Studio | {photos.length} photos</p>
        </div>
        <div className="photo-studio-header-actions">
          {selectedPhoto ? <motion.div className="photo-studio-selected-pill" animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity }}><span className="photo-studio-selected-dot" /><span>Photo #{selectedIndex} Selected</span></motion.div> : null}
          {lastImportCount > 1 ? <div className="photo-studio-alert-pill"><Upload size={14} /><span>{lastImportCount} photos imported</span></div> : null}
          {unreadCount ? <div className="photo-studio-alert-pill"><Bell size={14} /><span>{unreadCount} unread</span></div> : null}
          <button type="button" className="photo-studio-top-action import" onClick={() => uploadRef.current?.click()}><Upload size={16} />Import to Studio</button>
          <button type="button" className="photo-studio-top-action upload" onClick={() => cameraRef.current?.click()}><Camera size={16} />Upload Report</button>
          <button type="button" className="photo-studio-top-action print" onClick={() => setPrintMode(true)}><Printer size={16} />Print Report</button>
          <button type="button" className="photo-studio-top-action delete" onClick={handleDeleteSelected} disabled={!selectedPhoto}><Trash2 size={16} />Delete Photo</button>
        </div>
      </div>

      <div className="photo-studio-layout">
        <div className="photo-studio-gallery-panel">
          <div className="photo-studio-toolbar">
            <div className="photo-studio-toolbar-group"><span>Layout</span><div className="photo-studio-toggle-row"><button type="button" className={layout === "list" ? "active" : ""} onClick={() => setLayout("list")}><List size={14} /></button><button type="button" className={layout === "2x2" ? "active" : ""} onClick={() => setLayout("2x2")}>2x2</button><button type="button" className={layout === "4x4" ? "active" : ""} onClick={() => setLayout("4x4")}>4x4</button></div></div>
            <div className="photo-studio-toolbar-group"><span>Filter</span><div className="photo-studio-toggle-row"><button type="button" className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>All</button><button type="button" className={filter === "adjuster" ? "active" : ""} onClick={() => setFilter("adjuster")}>Adjuster</button><button type="button" className={filter === "manager" ? "active" : ""} onClick={() => setFilter("manager")}>Manager</button></div></div>
          </div>

          <div className="photo-studio-gallery-body">
            {layout === "list" ? <div className="photo-studio-list">{filteredPhotos.map((photo, index) => <ListItem key={photo.id} photo={photo} index={index} selectedId={selectedId} onClick={handlePhotoClick} />)}</div> : <div className={`photo-studio-grid ${layout === "2x2" ? "grid-2" : "grid-4"}`}>{filteredPhotos.map((photo, index) => <GridItem key={photo.id} photo={photo} index={index} layout={layout} selectedId={selectedId} draggedId={draggedId} dropIndex={dropIndex} onClick={handlePhotoClick} onDragStart={() => setDraggedId(photo.id)} onDragOver={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); setDropIndex(index); }} onDragLeave={() => setDropIndex(null)} onDrop={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); handleDrop(index); }} onDragEnd={() => { setDraggedId(""); setDropIndex(null); }} />)}</div>}
          </div>
        </div>

        <div className="photo-studio-editor-panel">
          <div className="photo-studio-tab-row"><button type="button" className={tab === "info" ? "active" : ""} onClick={() => setTab("info")}>Photo Info</button><button type="button" className={tab === "actions" ? "active" : ""} onClick={() => setTab("actions")}>Quick Actions</button><button type="button" className={tab === "manager" ? "active" : ""} onClick={() => setTab("manager")}>Manager Feedback{selectedPhoto?.hasUnreadFeedback ? <span className="photo-studio-unread-dot" /> : null}</button></div>
          {!selectedPhoto ? <div className="photo-studio-empty compact"><ImageIcon size={24} /><strong>Select a photo to continue</strong><span>Single-click selects and double-click opens the lightbox.</span></div> : null}
          {selectedPhoto && tab === "info" ? <InfoTab photo={selectedPhoto} onUpdatePhoto={updatePhoto} /> : null}
          {selectedPhoto && tab === "actions" ? <ActionsTab photos={photos} onPrint={() => setPrintMode(true)} onUpload={() => uploadRef.current?.click()} onCamera={() => cameraRef.current?.click()} /> : null}
          {selectedPhoto && tab === "manager" ? <ManagerTab photo={selectedPhoto} onUpdatePhoto={updatePhoto} /> : null}
        </div>
      </div>

      <AnimatePresence>{lightboxPhoto ? <Lightbox photo={lightboxPhoto} markupMode={markupMode} onClose={() => { setLightboxId(""); setMarkupMode(false); }} onToggleMarkup={() => setMarkupMode((current) => !current)} onSaveMarkup={(markupData) => updatePhoto(lightboxPhoto.id, { markupData })} /> : null}</AnimatePresence>
      <input ref={uploadRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => void importFiles(event, "files")} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(event) => void importFiles(event, "camera")} />
    </div>
  );
}

function ListItem({ photo, index, selectedId, onClick }: { photo: ClaimPhotoEntry; index: number; selectedId: string; onClick: (photo: ClaimPhotoEntry, event: MouseEvent<HTMLButtonElement>) => void }) {
  return (
    <motion.button type="button" className={`photo-studio-list-item ${selectedId === photo.id ? "is-selected" : ""} ${photo.colorCode ? `accent-${photo.colorCode}` : ""}`} onClick={(event) => onClick(photo, event)} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
      <div className="photo-studio-thumb"><img src={getPhotoSrc(photo)} alt={photo.title || photo.name} /></div>
      <div className="photo-studio-list-copy"><strong>{photo.title || `Photo #${index + 1}`}</strong><span>{photo.note || photo.caption || photo.stepLabel}</span><small>{formatTimestamp(photo.addedAt)}</small></div>
      <div className="photo-studio-list-badges"><span className="photo-studio-index-pill">{index + 1}</span>{photo.markedForQuickReview ? <Star size={14} className="photo-studio-star" /> : null}{photo.managerStatus === "approved" ? <CheckCircle2 size={14} /> : null}{photo.managerStatus === "needs-changes" ? <AlertCircle size={14} /> : null}</div>
    </motion.button>
  );
}

function GridItem(props: { photo: ClaimPhotoEntry; index: number; layout: GalleryLayout; selectedId: string; draggedId: string; dropIndex: number | null; onClick: (photo: ClaimPhotoEntry, event: MouseEvent<HTMLButtonElement>) => void; onDragStart: () => void; onDragOver: (event: DragEvent<HTMLButtonElement>) => void; onDragLeave: () => void; onDrop: (event: DragEvent<HTMLButtonElement>) => void; onDragEnd: () => void }) {
  const { photo, index, layout, selectedId, draggedId, dropIndex, onClick, onDragStart, onDragOver, onDragLeave, onDrop, onDragEnd } = props;
  return (
    <motion.button type="button" draggable className={`photo-studio-grid-card ${selectedId === photo.id ? "is-selected" : ""} ${dropIndex === index ? "is-drop-target" : ""} ${photo.colorCode ? `accent-${photo.colorCode}` : ""}`} onClick={(event) => onClick(photo, event)} onDragStart={onDragStart} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} onDragEnd={onDragEnd} animate={{ opacity: draggedId === photo.id ? 0.32 : 1, scale: draggedId === photo.id ? 0.92 : 1, rotate: draggedId === photo.id ? 2 : 0 }} whileHover={{ scale: draggedId === photo.id ? 0.92 : 1.02 }} whileTap={{ scale: 0.98 }}>
      <span className="photo-studio-grid-index">{index + 1}</span>
      <img src={getPhotoSrc(photo)} alt={photo.title || photo.name} />
      {layout === "2x2" ? <div className="photo-studio-grid-overlay"><div><strong>{photo.title || `Photo #${index + 1}`}</strong><span>{photo.groupTitle || photo.stepLabel}</span></div><GripVertical size={16} /></div> : null}
      <div className="photo-studio-grid-badges">{photo.markedForQuickReview ? <Star size={layout === "2x2" ? 16 : 14} className="photo-studio-star" /> : null}{photo.managerStatus === "approved" ? <CheckCircle2 size={layout === "2x2" ? 16 : 14} /> : null}{photo.managerStatus === "needs-changes" ? <AlertCircle size={layout === "2x2" ? 16 : 14} /> : null}{photo.managerStatus === "reviewed" ? <CheckCheck size={layout === "2x2" ? 16 : 14} /> : null}{photo.hasUnreadFeedback ? <Bell size={layout === "2x2" ? 16 : 14} /> : null}</div>
    </motion.button>
  );
}

function InfoTab({ photo, onUpdatePhoto }: { photo: ClaimPhotoEntry; onUpdatePhoto: (photoId: string, updates: Partial<ClaimPhotoEntry>) => void }) {
  const [title, setTitle] = useState(photo.title || "");
  const [groupTitle, setGroupTitle] = useState(photo.groupTitle || "");
  const [note, setNote] = useState(photo.note || photo.caption || "");
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    setTitle(photo.title || "");
    setGroupTitle(photo.groupTitle || "");
    setNote(photo.note || photo.caption || "");
  }, [photo]);

  function handleDictation() {
    const recognitionHost = window as unknown as {
      SpeechRecognition?: new () => { continuous: boolean; interimResults: boolean; onstart: (() => void) | null; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start(): void; };
      webkitSpeechRecognition?: new () => { continuous: boolean; interimResults: boolean; onstart: (() => void) | null; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start(): void; };
    };
    const SpeechRecognition = recognitionHost.SpeechRecognition || recognitionHost.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart = () => setIsRecording(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) setNote((current) => `${current}${current ? " " : ""}${transcript}`);
    };
    recognition.onerror = () => setIsRecording(false);
    recognition.onend = () => setIsRecording(false);
    recognition.start();
  }

  return (
    <div className="photo-studio-tab-panel">
      <div className="photo-studio-preview-card"><img src={getPhotoSrc(photo)} alt={photo.title || photo.name} /></div>
      <div className="photo-studio-color-grid">
        {colorCategories.map((category) => (
          <motion.button
            key={category.id}
            type="button"
            className={`photo-studio-color-button accent-${category.accent} ${photo.colorCode === category.id ? "active" : ""}`}
            onClick={() => onUpdatePhoto(photo.id, { colorCode: category.id })}
            whileHover={{ y: -2, scale: 1.01 }}
            whileTap={{ scale: 0.985 }}
          >
            <span />
            <strong>{category.name}</strong>
          </motion.button>
        ))}
      </div>
      <label className="photo-studio-field"><span>Title</span><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="North Wall Damage" /></label>
      <label className="photo-studio-field"><span>Group Title</span><input value={groupTitle} onChange={(event) => setGroupTitle(event.target.value)} placeholder="Exterior Assessment" /></label>
      <label className="photo-studio-field"><span>Note</span><textarea value={note} onChange={(event) => setNote(event.target.value)} rows={6} placeholder="Describe damage, location, severity..." /></label>
      <button type="button" className={`photo-studio-wide-button ${isRecording ? "is-recording" : ""}`} onClick={handleDictation}><Mic size={16} />{isRecording ? "Recording..." : "Dictate Note"}</button>
      <button type="button" className="photo-studio-wide-button is-highlight" onClick={() => onUpdatePhoto(photo.id, { markedForQuickReview: !photo.markedForQuickReview })}><Star size={16} />{photo.markedForQuickReview ? "Remove Quick Review" : "Mark for Quick Review"}</button>
      <button type="button" className="primary-button" onClick={() => onUpdatePhoto(photo.id, { title, groupTitle, note, caption: note })}><Save size={16} />Save Changes</button>
    </div>
  );
}

function ActionsTab({ photos, onPrint, onUpload, onCamera }: { photos: ClaimPhotoEntry[]; onPrint: () => void; onUpload: () => void; onCamera: () => void }) {
  return (
    <div className="photo-studio-tab-panel">
      <div className="photo-studio-action-grid">
        <motion.button type="button" className="photo-studio-action-card" onClick={onUpload} whileHover={{ y: -2, scale: 1.01 }} whileTap={{ scale: 0.985 }}><Upload size={24} /><strong>Upload Photos</strong><span>Select several photos at once</span></motion.button>
        <motion.button type="button" className="photo-studio-action-card" onClick={onCamera} whileHover={{ y: -2, scale: 1.01 }} whileTap={{ scale: 0.985 }}><Camera size={24} /><strong>Open Camera</strong><span>Capture new documentation</span></motion.button>
        <motion.button type="button" className="photo-studio-action-card" onClick={() => window.print()} whileHover={{ y: -2, scale: 1.01 }} whileTap={{ scale: 0.985 }}><Download size={24} /><strong>Download All</strong><span>{photos.length} photos</span></motion.button>
        <motion.button type="button" className="photo-studio-action-card" onClick={onPrint} whileHover={{ y: -2, scale: 1.01 }} whileTap={{ scale: 0.985 }}><Printer size={24} /><strong>Print Report</strong><span>4 photos per page</span></motion.button>
      </div>
      <div className="photo-studio-stats-grid"><div className="photo-studio-stat-card"><strong>{photos.length}</strong><span>Total Photos</span></div><div className="photo-studio-stat-card"><strong>{photos.filter((photo) => photo.markedForQuickReview).length}</strong><span>Quick Review</span></div><div className="photo-studio-stat-card"><strong>{photos.filter((photo) => Boolean(photo.markupData)).length}</strong><span>With Markup</span></div><div className="photo-studio-stat-card"><strong>{photos.filter((photo) => (photo.managerNotes?.length ?? 0) > 0).length}</strong><span>With Feedback</span></div></div>
    </div>
  );
}

function ManagerTab({ photo, onUpdatePhoto }: { photo: ClaimPhotoEntry; onUpdatePhoto: (photoId: string, updates: Partial<ClaimPhotoEntry>) => void }) {
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<ClaimPhotoManagerNoteStatus>("approved");
  function handleSend() {
    if (!content.trim()) return;
    const session = getWorkspaceSession();
    const note: ClaimPhotoManagerNote = { id: `note-${Date.now()}`, authorName: session.displayName, authorRole: session.role === "manager" ? "manager" : "supervisor", timestamp: new Date().toISOString(), content: content.trim(), status };
    onUpdatePhoto(photo.id, { managerNotes: [...(photo.managerNotes ?? []), note], managerStatus: status === "approved" ? "approved" : "needs-changes", hasUnreadFeedback: false });
    setContent("");
  }
  return (
    <div className="photo-studio-tab-panel">
      {(photo.managerNotes ?? []).length ? <div className="photo-studio-feedback-list">{(photo.managerNotes ?? []).map((note) => <div key={note.id} className={`photo-studio-feedback-card status-${note.status || "approved"}`}><div className="photo-studio-feedback-head"><div className="photo-studio-feedback-user"><User size={14} /><strong>{note.authorName}</strong></div><span>{formatTimestamp(note.timestamp)}</span></div><p>{note.content}</p><small>{note.authorRole} | {note.status || "comment"}</small></div>)}</div> : <div className="photo-studio-empty compact"><Bell size={24} /><strong>No feedback yet</strong><span>This thread will hold manager review notes.</span></div>}
      <label className="photo-studio-field"><span>Add Manager Feedback</span><textarea value={content} onChange={(event) => setContent(event.target.value)} rows={4} placeholder="Type your feedback..." /></label>
      <div className="photo-studio-feedback-actions"><select value={status} onChange={(event) => setStatus(event.target.value as ClaimPhotoManagerNoteStatus)}><option value="approved">Approved</option><option value="needs-changes">Needs Changes</option><option value="flagged">Flagged</option></select><button type="button" className="primary-button" onClick={handleSend}><Send size={16} />Send Feedback</button></div>
    </div>
  );
}

function Lightbox({ photo, markupMode, onClose, onToggleMarkup, onSaveMarkup }: { photo: ClaimPhotoEntry; markupMode: boolean; onClose: () => void; onToggleMarkup: () => void; onSaveMarkup: (markupData: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#ef4444");
  const [width, setWidth] = useState(4);
  const [history, setHistory] = useState<string[]>([]);
  const [step, setStep] = useState(-1);
  const palette = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#111827", "#ffffff"];

  useEffect(() => {
    if (!markupMode || !canvasRef.current || !photo.markupData) return;
    const context = canvasRef.current.getContext("2d");
    if (!context) return;
    const image = new Image();
    image.src = photo.markupData;
    image.onload = () => context.drawImage(image, 0, 0, canvasRef.current!.width, canvasRef.current!.height);
  }, [markupMode, photo.markupData]);

  function snapshot() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const next = history.slice(0, step + 1);
    next.push(canvas.toDataURL("image/png"));
    setHistory(next);
    setStep(next.length - 1);
  }

  function restore(index: number) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !history[index]) return;
    const image = new Image();
    image.src = history[index];
    image.onload = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
  }

  function start(event: MouseEvent<HTMLCanvasElement>) {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const rect = canvas.getBoundingClientRect();
    context.beginPath();
    context.moveTo(event.clientX - rect.left, event.clientY - rect.top);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = "round";
    context.lineJoin = "round";
  }

  function draw(event: MouseEvent<HTMLCanvasElement>) {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const rect = canvas.getBoundingClientRect();
    context.lineTo(event.clientX - rect.left, event.clientY - rect.top);
    context.stroke();
  }

  function stop() {
    if (!isDrawing) return;
    setIsDrawing(false);
    snapshot();
  }

  function saveMarkup() {
    const overlay = canvasRef.current;
    if (!overlay) return;
    const merged = document.createElement("canvas");
    merged.width = overlay.width;
    merged.height = overlay.height;
    const context = merged.getContext("2d");
    if (!context) return;
    const image = new Image();
    image.src = photo.previewSrc || photoFallback(photo.title || photo.name);
    image.onload = () => {
      context.drawImage(image, 0, 0, merged.width, merged.height);
      context.drawImage(overlay, 0, 0, merged.width, merged.height);
      onSaveMarkup(merged.toDataURL("image/png"));
      onClose();
    };
  }

  return (
    <motion.div className="photo-studio-lightbox-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="photo-studio-lightbox" initial={{ scale: 0.82, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.82, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 25 }} onClick={(event) => event.stopPropagation()}>
        <div className="photo-studio-lightbox-head"><div><strong>{photo.title || photo.name}</strong><span>{formatTimestamp(photo.addedAt)}</span></div><div className="photo-studio-lightbox-actions">{!markupMode ? <button type="button" className="primary-button" onClick={onToggleMarkup}><Pencil size={16} />Mark Up Photo</button> : <><button type="button" className="primary-button" onClick={saveMarkup}><Save size={16} />Save Markup</button><button type="button" className="ghost-button" onClick={onToggleMarkup}>Cancel</button></>}<button type="button" className="ghost-button" onClick={onClose}><X size={16} /></button></div></div>
        {markupMode ? <div className="photo-studio-markup-toolbar"><div className="photo-studio-markup-palette">{palette.map((tone) => <button key={tone} type="button" className={`photo-studio-color-dot ${color === tone ? "active" : ""}`} style={{ background: tone }} onClick={() => setColor(tone)} />)}</div><select value={width} onChange={(event) => setWidth(Number(event.target.value))}><option value={2}>Thin</option><option value={4}>Medium</option><option value={6}>Thick</option><option value={10}>Very Thick</option></select><button type="button" className="ghost-button" onClick={() => { if (step > 0) { const next = step - 1; setStep(next); restore(next); } }}><Undo size={16} />Undo</button><button type="button" className="ghost-button" onClick={() => { if (step < history.length - 1) { const next = step + 1; setStep(next); restore(next); } }}><Redo size={16} />Redo</button><button type="button" className="ghost-button danger" onClick={() => { const canvas = canvasRef.current; const context = canvas?.getContext("2d"); if (!canvas || !context) return; context.clearRect(0, 0, canvas.width, canvas.height); snapshot(); }}><Trash2 size={16} />Clear Canvas</button></div> : null}
        <div className="photo-studio-lightbox-stage"><img src={getPhotoSrc(photo)} alt={photo.title || photo.name} className={markupMode ? "underlay" : ""} />{markupMode ? <canvas ref={canvasRef} width={1200} height={900} onMouseDown={start} onMouseMove={draw} onMouseUp={stop} onMouseLeave={stop} /> : null}</div>
      </motion.div>
    </motion.div>
  );
}

function PrintReport({ claim, photos, onClose }: { claim: ClaimRecord; photos: ClaimPhotoEntry[]; onClose: () => void }) {
  useEffect(() => { window.print(); }, []);
  const pages: ClaimPhotoEntry[][] = [];
  for (let index = 0; index < photos.length; index += 4) pages.push(photos.slice(index, index + 4));
  return (
    <div className="photo-studio-print">
      <button type="button" className="photo-studio-print-close" onClick={onClose}>Close Preview</button>
      {pages.map((page, pageIndex) => <div key={`page-${pageIndex}`} className="photo-studio-print-page"><div className="photo-studio-print-head"><strong>Photo Documentation Report</strong><span>Page {pageIndex + 1} of {pages.length} | {claim.claimNumber} | {claim.insuredName}</span></div>{page.map((photo, index) => <div key={photo.id} className="photo-studio-print-row"><div className="photo-studio-print-image"><img src={getPhotoSrc(photo)} alt={photo.title || photo.name} /></div><div className="photo-studio-print-copy"><strong>{photo.title || `Photo #${index + 1}`}</strong><span>{photo.groupTitle || photo.stepLabel}</span><p>{photo.note || photo.caption || "No note added."}</p><small>{photo.uploaderName || "ALLin"} | {photo.managerStatus || "pending"}</small></div></div>)}</div>)}
    </div>
  );
}

export default PhotoStudioSystem;
