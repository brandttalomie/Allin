import { useEffect, useMemo, useRef, useState } from "react";

type PaceMode = "steady" | "conversational" | "stage";

interface TeleprompterSegment {
  id: string;
  type: "point" | "line" | "pause";
  label: string;
  notes?: string;
  startMs: number;
  endMs: number;
  durationMs: number;
}

interface TeleprompterPlan {
  segments: TeleprompterSegment[];
  totalMs: number;
  totalWords: number;
}

const DEFAULT_SPEECH = `Good afternoon everyone, and thank you for being here.

Today I want to show you where we are, what we have learned, and what comes next.

First, our team focused on simplifying the experience so people can move faster with less confusion.
Second, we learned that the strongest results came when we communicated early and clearly.
Finally, we have a practical next step, and it is one we are ready to move on right now.

My goal today is simple: leave you with a clear direction, confidence in the plan, and a shared understanding of the next move.`;

const STORAGE_KEY = "allin-teleprompter-plan";

function splitMainPoints(value: string) {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function splitSpeech(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .flatMap((paragraph) => paragraph.match(/[^.!?]+[.!?]?/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [paragraph]);
}

function countWords(text: string) {
  return (text.match(/\b[\w'-]+\b/g) ?? []).length;
}

function getPauseMs(text: string, index: number, total: number, pauseMultiplier: number) {
  const trimmed = text.trim();
  const endsWithSoftPause = /[,;:]$/.test(trimmed);
  const endsWithFullPause = /[.!?]$/.test(trimmed);
  const basePause = endsWithSoftPause ? 420 : endsWithFullPause ? 950 : 280;
  const paragraphBreath = index < total - 1 ? 180 : 0;
  return Math.round((basePause + paragraphBreath) * pauseMultiplier);
}

function formatClock(ms: number) {
  const rounded = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function buildPlan({
  speech,
  mainPoints,
  targetMinutes,
  paceMode,
}: {
  speech: string;
  mainPoints: string[];
  targetMinutes: number;
  paceMode: PaceMode;
}): TeleprompterPlan {
  const baseWpm = paceMode === "steady" ? 128 : paceMode === "stage" ? 116 : 138;
  const lines = splitSpeech(speech);
  const totalWords = countWords(speech);
  const estimatedMinutes = totalWords / Math.max(baseWpm, 1);
  const targetScale = targetMinutes > 0 && estimatedMinutes > 0
    ? clamp(targetMinutes / estimatedMinutes, 0.72, 1.45)
    : 1;
  const pauseMultiplier = paceMode === "stage" ? 1.18 : paceMode === "steady" ? 1.06 : 0.94;
  const pointFrequency = mainPoints.length > 0 ? Math.max(1, Math.floor(lines.length / mainPoints.length)) : 0;

  const segments: TeleprompterSegment[] = [];
  let cursor = 0;
  let pointIndex = 0;

  lines.forEach((line, index) => {
    if (pointFrequency > 0 && index % pointFrequency === 0 && pointIndex < mainPoints.length) {
      const pointDurationMs = 1400;
      segments.push({
        id: `point-${pointIndex}`,
        type: "point",
        label: mainPoints[pointIndex],
        notes: "Main point cue",
        startMs: cursor,
        endMs: cursor + pointDurationMs,
        durationMs: pointDurationMs,
      });
      cursor += pointDurationMs;
      pointIndex += 1;
    }

    const words = Math.max(1, countWords(line));
    const speakingMs = Math.round((((words / baseWpm) * 60 * 1000) + Math.min(words, 18) * 55) * targetScale);
    segments.push({
      id: `line-${index}`,
      type: "line",
      label: line,
      notes: words <= 8 ? "Short emphasis line" : words >= 22 ? "Take it slow and stay measured" : "Keep a calm conversational pace",
      startMs: cursor,
      endMs: cursor + speakingMs,
      durationMs: speakingMs,
    });
    cursor += speakingMs;

    const pauseMs = getPauseMs(line, index, lines.length, pauseMultiplier);
    if (pauseMs > 300) {
      segments.push({
        id: `pause-${index}`,
        type: "pause",
        label: pauseMs >= 900 ? "Pause and breathe" : "Small pause",
        notes: pauseMs >= 900 ? "Let the point land before continuing" : "Quick reset before the next phrase",
        startMs: cursor,
        endMs: cursor + pauseMs,
        durationMs: pauseMs,
      });
      cursor += pauseMs;
    }
  });

  while (pointIndex < mainPoints.length) {
    const pointDurationMs = 1400;
    segments.push({
      id: `point-tail-${pointIndex}`,
      type: "point",
      label: mainPoints[pointIndex],
      notes: "Closing reminder",
      startMs: cursor,
      endMs: cursor + pointDurationMs,
      durationMs: pointDurationMs,
    });
    cursor += pointDurationMs;
    pointIndex += 1;
  }

  return {
    segments,
    totalMs: cursor,
    totalWords,
  };
}

export function TeleprompterPage() {
  const [title, setTitle] = useState("Presentation Flow Coach");
  const [speech, setSpeech] = useState(DEFAULT_SPEECH);
  const [mainPointsInput, setMainPointsInput] = useState("Opening direction\nWhat we learned\nWhat comes next");
  const [targetMinutes, setTargetMinutes] = useState(4);
  const [paceMode, setPaceMode] = useState<PaceMode>("steady");
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [fontScale, setFontScale] = useState(1);
  const autoplayStartedAtRef = useRef<number | null>(null);
  const elapsedOffsetRef = useRef(0);
  const activeSegmentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    try {
      const saved = JSON.parse(raw) as {
        title?: string;
        speech?: string;
        mainPointsInput?: string;
        targetMinutes?: number;
        paceMode?: PaceMode;
      };
      if (saved.title) setTitle(saved.title);
      if (saved.speech) setSpeech(saved.speech);
      if (saved.mainPointsInput) setMainPointsInput(saved.mainPointsInput);
      if (saved.targetMinutes) setTargetMinutes(saved.targetMinutes);
      if (saved.paceMode) setPaceMode(saved.paceMode);
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ title, speech, mainPointsInput, targetMinutes, paceMode }),
    );
  }, [title, speech, mainPointsInput, targetMinutes, paceMode]);

  useEffect(() => {
    if (!isPlaying) return;

    let frameId = 0;
    const tick = () => {
      if (autoplayStartedAtRef.current === null) {
        autoplayStartedAtRef.current = performance.now();
      }
      const nextElapsed = elapsedOffsetRef.current + (performance.now() - autoplayStartedAtRef.current);
      setElapsedMs(nextElapsed);
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [isPlaying]);

  useEffect(() => {
    activeSegmentRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [elapsedMs]);

  const mainPoints = useMemo(() => splitMainPoints(mainPointsInput), [mainPointsInput]);
  const plan = useMemo(
    () => buildPlan({ speech, mainPoints, targetMinutes, paceMode }),
    [speech, mainPoints, targetMinutes, paceMode],
  );

  useEffect(() => {
    if (elapsedMs > plan.totalMs) {
      setIsPlaying(false);
      autoplayStartedAtRef.current = null;
      elapsedOffsetRef.current = plan.totalMs;
      setElapsedMs(plan.totalMs);
    }
  }, [elapsedMs, plan.totalMs]);

  const activeIndex = plan.segments.findIndex((segment) => elapsedMs >= segment.startMs && elapsedMs < segment.endMs);
  const safeActiveIndex = activeIndex >= 0 ? activeIndex : 0;
  const activeSegment = plan.segments[safeActiveIndex];
  const upcomingSegment = plan.segments[safeActiveIndex + 1];
  const estimatedMinutes = Math.max(plan.totalMs / 60000, 0.1);
  const progress = plan.totalMs ? clamp((elapsedMs / plan.totalMs) * 100, 0, 100) : 0;

  function togglePlayback() {
    if (isPlaying) {
      setIsPlaying(false);
      if (autoplayStartedAtRef.current !== null) {
        elapsedOffsetRef.current += performance.now() - autoplayStartedAtRef.current;
      }
      autoplayStartedAtRef.current = null;
      return;
    }

    autoplayStartedAtRef.current = performance.now();
    setIsPlaying(true);
  }

  function resetPlayback() {
    setIsPlaying(false);
    setElapsedMs(0);
    elapsedOffsetRef.current = 0;
    autoplayStartedAtRef.current = null;
  }

  function jumpToSegment(segment: TeleprompterSegment) {
    setElapsedMs(segment.startMs);
    elapsedOffsetRef.current = segment.startMs;
    autoplayStartedAtRef.current = isPlaying ? performance.now() : null;
  }

  return (
    <section className="teleprompter-page">
      <div className="teleprompter-hero">
        <div>
          <span className="teleprompter-kicker">Standalone speech widget</span>
          <h1>{title}</h1>
          <p>
            Build your speech, set your timing, and rehearse against a karaoke-style speaking guide with recommended pauses.
          </p>
        </div>
        <div className="teleprompter-hero-actions">
          <a className="teleprompter-link-chip" href="/dashboard">Back to AllIn</a>
          <button type="button" className="teleprompter-link-chip" onClick={() => window.open("/teleprompter", "_blank", "noopener,noreferrer")}>
            Open in new window
          </button>
        </div>
      </div>

      <div className="teleprompter-layout">
        <section className="teleprompter-panel teleprompter-form-panel">
          <div className="teleprompter-section-heading">
            <div>
              <h2>Input Dashboard</h2>
              <p>Paste your speech, outline your key beats, and let the pacing engine break it into delivery cues.</p>
            </div>
          </div>

          <label className="teleprompter-field">
            <span>Presentation title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Quarterly plan update" />
          </label>

          <label className="teleprompter-field">
            <span>Main points</span>
            <textarea
              rows={4}
              value={mainPointsInput}
              onChange={(event) => setMainPointsInput(event.target.value)}
              placeholder="One main point per line"
            />
          </label>

          <label className="teleprompter-field">
            <span>Full speech</span>
            <textarea
              className="teleprompter-textarea-lg"
              rows={14}
              value={speech}
              onChange={(event) => setSpeech(event.target.value)}
              placeholder="Type the full wording you want to deliver"
            />
          </label>

          <div className="teleprompter-controls-grid">
            <label className="teleprompter-field">
              <span>Target minutes</span>
              <input
                type="number"
                min={1}
                max={60}
                value={targetMinutes}
                onChange={(event) => setTargetMinutes(Number(event.target.value) || 1)}
              />
            </label>

            <label className="teleprompter-field">
              <span>Delivery style</span>
              <select value={paceMode} onChange={(event) => setPaceMode(event.target.value as PaceMode)}>
                <option value="steady">Steady presenter</option>
                <option value="conversational">Conversational</option>
                <option value="stage">Big stage / slower emphasis</option>
              </select>
            </label>

            <label className="teleprompter-field">
              <span>Prompt size</span>
              <input
                type="range"
                min={0.85}
                max={1.4}
                step={0.05}
                value={fontScale}
                onChange={(event) => setFontScale(Number(event.target.value))}
              />
            </label>
          </div>

          <div className="teleprompter-summary-grid">
            <div className="teleprompter-stat-card">
              <span>Estimated runtime</span>
              <strong>{estimatedMinutes.toFixed(1)} min</strong>
            </div>
            <div className="teleprompter-stat-card">
              <span>Word count</span>
              <strong>{plan.totalWords}</strong>
            </div>
            <div className="teleprompter-stat-card">
              <span>Suggested cues</span>
              <strong>{plan.segments.filter((segment) => segment.type !== "pause").length}</strong>
            </div>
          </div>

          <div className="teleprompter-notes-card">
            <strong>How this is paced</strong>
            <p>
              Full-stop punctuation gets a longer breathing pause, shorter punctuation gets a smaller reset, and key points are surfaced as cue cards so you can land your message without rushing.
            </p>
          </div>
        </section>

        <section className="teleprompter-panel teleprompter-stage-panel">
          <div className="teleprompter-section-heading">
            <div>
              <h2>Readable Output</h2>
              <p>Use the controls below to rehearse live, or click any row to jump to that exact speaking moment.</p>
            </div>
          </div>

          <div className="teleprompter-toolbar">
            <button type="button" className="teleprompter-primary-button" onClick={togglePlayback}>
              {isPlaying ? "Pause rehearsal" : "Start rehearsal"}
            </button>
            <button type="button" className="teleprompter-secondary-button" onClick={resetPlayback}>
              Reset
            </button>
            <div className="teleprompter-time-chip">{formatClock(elapsedMs)} / {formatClock(plan.totalMs)}</div>
          </div>

          <div className="teleprompter-progress-shell" aria-label="Speech timing progress">
            <span style={{ width: `${progress}%` }} />
          </div>

          <div className="teleprompter-live-grid">
            <div className="teleprompter-live-card">
              <span className="teleprompter-live-label">Now</span>
              <strong>{activeSegment?.label ?? "Ready when you are"}</strong>
              <p>{activeSegment?.notes ?? "Press start rehearsal to begin."}</p>
            </div>
            <div className="teleprompter-live-card teleprompter-live-card-muted">
              <span className="teleprompter-live-label">Next</span>
              <strong>{upcomingSegment?.label ?? "End of script"}</strong>
              <p>{upcomingSegment?.notes ?? "You are at the end of the plan."}</p>
            </div>
          </div>

          <div className="teleprompter-script" style={{ ["--teleprompter-font-scale" as string]: fontScale.toString() }}>
            {plan.segments.map((segment, index) => {
              const state =
                elapsedMs >= segment.endMs
                  ? "done"
                  : elapsedMs >= segment.startMs && elapsedMs < segment.endMs
                    ? "active"
                    : index === safeActiveIndex + 1
                      ? "next"
                      : "idle";

              return (
                <div
                  key={segment.id}
                  ref={state === "active" ? activeSegmentRef : null}
                  className={`teleprompter-script-row teleprompter-script-row-${segment.type} teleprompter-script-row-${state}`}
                  onClick={() => jumpToSegment(segment)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      jumpToSegment(segment);
                    }
                  }}
                >
                  <div className="teleprompter-script-time">{formatClock(segment.startMs)}</div>
                  <div className="teleprompter-script-copy">
                    <strong>{segment.label}</strong>
                    <span>{segment.notes}</span>
                  </div>
                  <div className="teleprompter-script-duration">{(segment.durationMs / 1000).toFixed(1)}s</div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </section>
  );
}
