import { useEffect, useMemo, useState } from "react";
import type { CannedPhrase, ClaimRecord, ClaimStep, ClaimStepKey, NoteTemplate } from "../../../../shared/src";
import {
  addChecklistItem,
  addClaimChecklistItem,
  getCannedPhrases,
  getClaimNoteTemplate,
  getClaimPhrases,
  getChecklistBlueprint,
  getNoteTemplate,
  removeClaimChecklistItem,
  removeChecklistItem,
  resetCannedPhrase,
  resetClaimCannedPhrase,
  resetClaimNoteTemplate,
  resetNoteTemplate,
  updateClaimCannedPhrase,
  updateClaimNoteTemplate,
  updateCannedPhrase,
  updateNoteTemplate,
} from "../../services/api";

const stepDraftDefaults: Record<ClaimStepKey, string> = {
  assignment: "",
  contact: "",
  inspection: "",
  estimate: "",
  resolution: "",
};

const wrapperStep = "final-note";
const lossTypePresetOptions: Array<{ value: CannedPhrase["lossType"]; label: string; helper: string }> = [
  { value: "all", label: "All Claims", helper: "Shared macro fallback" },
  { value: "water", label: "Water", helper: "Water-specific preset" },
  { value: "wind", label: "Wind", helper: "Wind-specific preset" },
  { value: "hail", label: "Hail", helper: "Hail-specific preset" },
  { value: "other", label: "Other", helper: "Other-claim preset" },
];

export function ChecklistCustomizationWizard({
  embedded = false,
  claim,
  onClaimUpdated,
  getManagerHint,
  getManagerSuggestion,
}: {
  embedded?: boolean;
  claim?: ClaimRecord | null;
  onClaimUpdated?: (claim: ClaimRecord | null) => void;
  getManagerHint?: (stepKey: ClaimStepKey) => string;
  getManagerSuggestion?: (stepKey: ClaimStepKey, itemKey: string) => string;
}) {
  const [template, setTemplate] = useState<NoteTemplate | null>(null);
  const [phrases, setPhrases] = useState<CannedPhrase[]>([]);
  const [blueprint, setBlueprint] = useState<ClaimStep[]>([]);
  const [savedMessage, setSavedMessage] = useState("");
  const [newItems, setNewItems] = useState(stepDraftDefaults);
  const [activeStepKey, setActiveStepKey] = useState<ClaimStepKey | typeof wrapperStep>("assignment");
  const [selectedLossType, setSelectedLossType] = useState<CannedPhrase["lossType"]>("all");
  const isClaimScoped = Boolean(claim);
  const effectiveLossType: CannedPhrase["lossType"] = claim?.lossType ?? selectedLossType;

  useEffect(() => {
    async function load() {
      if (claim) {
        setTemplate(await getClaimNoteTemplate(claim.id));
        setPhrases(await getClaimPhrases(claim.id, claim.steps, claim.lossType));
        setBlueprint(claim.steps);
        return;
      }
      setTemplate(await getNoteTemplate());
      const nextPhrases = await getCannedPhrases();
      setPhrases(nextPhrases.filter((phrase) => phrase.lossType === selectedLossType || phrase.lossType === "all"));
      setBlueprint(await getChecklistBlueprint());
    }

    void load();
  }, [claim, selectedLossType]);

  const phraseMap = useMemo(() => {
    const nextMap: Record<string, string> = {};
    phrases
      .slice()
      .sort((left, right) => {
        const leftPriority = left.lossType === effectiveLossType ? 1 : 0;
        const rightPriority = right.lossType === effectiveLossType ? 1 : 0;
        return leftPriority - rightPriority;
      })
      .forEach((phrase) => {
        nextMap[phrase.checklistItemKey] = phrase.canned;
      });
    return nextMap;
  }, [effectiveLossType, phrases]);

  const activeStep = blueprint.find((step) => step.key === activeStepKey) ?? null;
  const activeManagerHint =
    activeStep && activeStepKey !== wrapperStep && getManagerHint
      ? getManagerHint(activeStep.key)
      : "";

  async function saveTemplate() {
    if (!template) return;
    if (claim) {
      await updateClaimNoteTemplate(claim.id, template);
      setSavedMessage("Saved final note wrapper for this claim only.");
      onClaimUpdated?.(claim);
      return;
    }
    await updateNoteTemplate(template);
    setSavedMessage("Saved final note wrapper for all claims using this workflow.");
  }

  async function savePhrase(itemKey: string, value: string) {
    if (claim) {
      const updated = await updateClaimCannedPhrase(claim.id, itemKey, value);
      setPhrases([...updated]);
      setSavedMessage("Saved checkbox phrase update for this claim.");
      onClaimUpdated?.(claim);
      return;
    }
    const updated = await updateCannedPhrase(itemKey, value, selectedLossType);
    setPhrases(updated.filter((phrase) => phrase.lossType === selectedLossType || phrase.lossType === "all"));
    setSavedMessage(
      selectedLossType === "all"
        ? "Saved checkbox phrase update for the shared default macro."
        : `Saved checkbox phrase update for ${selectedLossType} claims.`,
    );
  }

  async function handleResetPhrase(itemKey: string) {
    if (claim) {
      const updated = await resetClaimCannedPhrase(claim.id, itemKey);
      setPhrases([...updated]);
      setSavedMessage("Reset this checklist phrase back to the underlying workflow default for the active claim.");
      onClaimUpdated?.(claim);
      return;
    }

    const updated = await resetCannedPhrase(itemKey, selectedLossType);
    setPhrases(updated.filter((phrase) => phrase.lossType === selectedLossType || phrase.lossType === "all"));
    setSavedMessage(
      selectedLossType === "all"
        ? "Reset this checklist phrase back to the shared default."
        : `Reset this checklist phrase back to the ${selectedLossType} preset.`,
    );
  }

  async function handleResetActiveStep() {
    if (!activeStep || activeStepKey === wrapperStep) return;
    for (const item of activeStep.items) {
      if (claim) {
        await resetClaimCannedPhrase(claim.id, item.key);
      } else {
        await resetCannedPhrase(item.key, selectedLossType);
      }
    }

    if (claim) {
      setPhrases(await getClaimPhrases(claim.id, activeStep.items.length ? blueprint : claim.steps, claim.lossType));
      setSavedMessage(`Reset all checklist phrases in ${activeStep.label} for this claim.`);
      onClaimUpdated?.(claim);
      return;
    }

    const updated = await getCannedPhrases();
    setPhrases(updated.filter((phrase) => phrase.lossType === selectedLossType || phrase.lossType === "all"));
    setSavedMessage(
      selectedLossType === "all"
        ? `Reset all checklist phrases in ${activeStep.label} back to the shared defaults.`
        : `Reset all checklist phrases in ${activeStep.label} back to the ${selectedLossType} preset.`,
    );
  }

  async function handleResetTemplate() {
    if (!template) return;
    if (claim) {
      const resetTemplate = await resetClaimNoteTemplate(claim.id);
      setTemplate(resetTemplate);
      setSavedMessage("Reset this claim's final note wrapper back to the workflow default.");
      onClaimUpdated?.(claim);
      return;
    }
    const resetTemplate = await resetNoteTemplate();
    setTemplate(resetTemplate);
    setSavedMessage("Reset the final note wrapper back to the global default.");
  }

  async function handleAddItem(stepKey: ClaimStepKey) {
    const label = newItems[stepKey].trim();
    if (!label) {
      setSavedMessage("Enter a checkbox label before adding it to this checkpoint.");
      return;
    }

    if (claim) {
      const updatedClaim = await addClaimChecklistItem(claim.id, stepKey, label);
      if (updatedClaim) {
        setBlueprint(updatedClaim.steps);
        setPhrases(await getClaimPhrases(claim.id, updatedClaim.steps, updatedClaim.lossType));
        onClaimUpdated?.(updatedClaim);
      }
      setNewItems((current) => ({ ...current, [stepKey]: "" }));
      setSavedMessage(`Added a new checklist checkbox to this claim's ${stepKey} section.`);
      return;
    }

    const nextBlueprint = await addChecklistItem(stepKey, label);
    setNewItems((current) => ({ ...current, [stepKey]: "" }));
    setBlueprint(nextBlueprint);
    const nextPhrases = await getCannedPhrases();
    setPhrases(nextPhrases.filter((phrase) => phrase.lossType === selectedLossType || phrase.lossType === "all"));
    setSavedMessage(
      selectedLossType === "all"
        ? `Added a new checklist checkbox to ${stepKey}.`
        : `Added a new checklist checkbox to ${stepKey} with a ${selectedLossType} macro preset.`,
    );
  }

  async function handleRemoveItem(stepKey: ClaimStepKey, itemKey: string) {
    if (claim) {
      const updatedClaim = await removeClaimChecklistItem(claim.id, stepKey, itemKey);
      if (updatedClaim) {
        setBlueprint(updatedClaim.steps);
        setPhrases(await getClaimPhrases(claim.id, updatedClaim.steps, updatedClaim.lossType));
        onClaimUpdated?.(updatedClaim);
      }
      setSavedMessage("Removed checklist checkbox from this claim only.");
      return;
    }

    setBlueprint(await removeChecklistItem(stepKey, itemKey));
    const nextPhrases = await getCannedPhrases();
    setPhrases(nextPhrases.filter((phrase) => phrase.lossType === selectedLossType || phrase.lossType === "all"));
    setSavedMessage("Removed checklist checkbox from the global template.");
  }

  return (
    <div className={`wizard-shell ${embedded ? "wizard-shell-embedded" : ""}`}>
      <div className="panel wizard-nav">
        <h3 style={{ marginTop: 0 }}>{embedded ? "Checklist phrases" : "Claim Checkpoints"}</h3>
        {!isClaimScoped ? (
          <div className="list">
            {lossTypePresetOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`step-pill step-pill-button ${selectedLossType === option.value ? "active" : ""}`}
                onClick={() => setSelectedLossType(option.value)}
              >
                <span>{option.label.slice(0, 1)}</span>
                <div>
                  <strong>{option.label}</strong>
                  <div className="muted">{option.helper}</div>
                </div>
              </button>
            ))}
          </div>
        ) : null}
        <div className="list">
          {blueprint.map((step, index) => (
            <button
              key={step.key}
              type="button"
              className={`step-pill step-pill-button ${activeStepKey === step.key ? "active" : ""}`}
              onClick={() => setActiveStepKey(step.key)}
            >
              <span>{index + 1}</span>
              <div>
                <strong>{step.label}</strong>
                <div className="muted">{step.items.length} customizable checkmarks</div>
              </div>
            </button>
          ))}
          <button
            type="button"
            className={`step-pill step-pill-button ${activeStepKey === wrapperStep ? "active" : ""}`}
            onClick={() => setActiveStepKey(wrapperStep)}
          >
            <span>{blueprint.length + 1}</span>
            <div>
              <strong>Final Note</strong>
              <div className="muted">Intro, transition, and closing wrapper</div>
            </div>
          </button>
        </div>
        <div className="card">
          <strong>{embedded ? "Tied directly to the checklist" : "How to use this page"}</strong>
          <div className="muted" style={{ marginTop: 6 }}>
            Flip through each checkpoint, adjust the sentence for each checklist checkmark, and keep generated file-note output aligned to the workflow adjusters actually use.
          </div>
        </div>
        {savedMessage ? <div className="success-box">{savedMessage}</div> : null}
      </div>

      <div className="panel">
        {activeStep && activeStepKey !== wrapperStep ? (
          <div className="page-grid">
            <div className="section-heading">
              <div>
                <h3 style={{ margin: 0 }}>{activeStep.label}</h3>
                <div className="muted" style={{ marginTop: 6 }}>
                  {isClaimScoped
                    ? "Edit the canned language that should appear when this checkpoint item is checked for the active claim."
                    : `Edit the canned language that should appear for ${selectedLossType === "all" ? "shared default" : `${selectedLossType} claim`} macros when this checkpoint item is checked.`}
                </div>
              </div>
              <span className="muted">{activeStep.items.length} checkmarks</span>
            </div>

            <div className="action-strip" style={{ justifyContent: "flex-start" }}>
              <button type="button" className="ghost-button" onClick={() => void handleResetActiveStep()}>
                Reset This Step
              </button>
            </div>

            {activeManagerHint ? (
              <div className="manager-hint-banner">
                Manager note for this step: {activeManagerHint}
              </div>
            ) : null}

            <div className="list">
              {activeStep.items.map((item) => (
                <div key={item.key} className="card customization-checkpoint">
                  <div className="section-heading">
                    <strong>{item.label}</strong>
                    <div className="action-strip" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={() => void handleResetPhrase(item.key)}
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        className="symbol-button"
                        title="Remove checkmark"
                        onClick={() => void handleRemoveItem(activeStep.key, item.key)}
                      >
                        -
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={phraseMap[item.key] ?? ""}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPhrases((current) => {
                        const existing = current.find(
                          (phrase) =>
                            phrase.checklistItemKey === item.key &&
                            phrase.lossType === effectiveLossType,
                        );
                        if (!existing) {
                          return [
                            ...current,
                            { lossType: effectiveLossType, checklistItemKey: item.key, canned: value },
                          ];
                        }
                        return current.map((phrase) =>
                          phrase.checklistItemKey === item.key && phrase.lossType === effectiveLossType
                            ? { ...phrase, canned: value }
                            : phrase,
                        );
                      });
                    }}
                      onBlur={(event) => void savePhrase(item.key, event.target.value)}
                  />
                  {getManagerSuggestion ? (
                    <div className="manager-hint-banner" style={{ marginTop: 10 }}>
                      Manager suggestion: {getManagerSuggestion(activeStep.key, item.key) || "No manager suggestion saved for this checkmark yet."}
                    </div>
                  ) : null}
                  <div className="muted" style={{ marginTop: 8 }}>
                    {isClaimScoped
                      ? "Claim-specific"
                      : `${selectedLossType === "all" ? "Shared default" : `${selectedLossType} preset`}`}{" "}
                    note output: {phraseMap[item.key] ?? "No phrase saved yet."}
                  </div>
                </div>
              ))}
            </div>

            <div className="card customization-add-card">
              <div className="section-heading">
                <strong>Add checkmark to {activeStep.label}</strong>
                <button
                  type="button"
                  className="symbol-button"
                  title="Add checkmark"
                  onClick={() => void handleAddItem(activeStep.key)}
                >
                  +
                </button>
              </div>
              <input
                value={newItems[activeStep.key]}
                placeholder="Example: Confirmed mitigation vendor details"
                onChange={(event) => setNewItems((current) => ({ ...current, [activeStep.key]: event.target.value }))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void handleAddItem(activeStep.key);
                  }
                }}
              />
              <div className="action-strip" style={{ justifyContent: "flex-start" }}>
                <button type="button" className="primary-button" onClick={() => void handleAddItem(activeStep.key)}>
                  Add Checkmark
                </button>
              </div>
              <div className="muted" style={{ marginTop: 8 }}>
                {isClaimScoped
                  ? "New checkmarks added here stay attached to this claim only."
                  : "New checkmarks added here become available across the claims workflow, and the selected macro preset controls what note language fires for that claim type."}
              </div>
            </div>
          </div>
        ) : null}

        {activeStepKey === wrapperStep && template ? (
          <div className="page-grid">
            <div className="section-heading">
              <div>
                <h3 style={{ margin: 0 }}>Final Note Wrapper</h3>
                <div className="muted" style={{ marginTop: 6 }}>
                  {isClaimScoped
                    ? "These fields shape the opening, transition, and closing language used for this claim's generated file note."
                    : "These fields shape the opening, transition, and closing language used across generated file notes."}
                </div>
              </div>
            </div>
            <div className="form-grid">
              <label className="full-span">
                Note intro
                <textarea rows={3} value={template.intro} onChange={(event) => setTemplate({ ...template, intro: event.target.value })} />
              </label>
              <label className="full-span">
                Transition phrasing
                <textarea rows={3} value={template.transition} onChange={(event) => setTemplate({ ...template, transition: event.target.value })} />
              </label>
              <label className="full-span">
                Note closing
                <textarea rows={3} value={template.closing} onChange={(event) => setTemplate({ ...template, closing: event.target.value })} />
              </label>
            </div>
            <div className="action-strip">
              <button type="button" className="primary-button" onClick={() => void saveTemplate()}>
                {isClaimScoped ? "Save This Claim" : "Save Global Defaults"}
              </button>
              <button type="button" className="ghost-button" onClick={() => void handleResetTemplate()}>
                Reset Wrapper
              </button>
            </div>
          </div>
        ) : null}

        {!template && !activeStep ? <div className="card">Loading customization wizard...</div> : null}
      </div>
    </div>
  );
}
