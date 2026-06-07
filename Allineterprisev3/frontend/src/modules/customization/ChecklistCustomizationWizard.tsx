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

export function ChecklistCustomizationWizard({
  embedded = false,
  claim,
  onClaimUpdated,
  getManagerHint,
}: {
  embedded?: boolean;
  claim?: ClaimRecord | null;
  onClaimUpdated?: (claim: ClaimRecord | null) => void;
  getManagerHint?: (stepKey: ClaimStepKey) => string;
}) {
  const [template, setTemplate] = useState<NoteTemplate | null>(null);
  const [phrases, setPhrases] = useState<CannedPhrase[]>([]);
  const [blueprint, setBlueprint] = useState<ClaimStep[]>([]);
  const [savedMessage, setSavedMessage] = useState("");
  const [newItems, setNewItems] = useState(stepDraftDefaults);
  const [activeStepKey, setActiveStepKey] = useState<ClaimStepKey | typeof wrapperStep>("assignment");
  const isClaimScoped = Boolean(claim);

  useEffect(() => {
    async function load() {
      if (claim) {
        setTemplate(await getClaimNoteTemplate(claim.id));
        setPhrases(await getClaimPhrases(claim.id, claim.steps));
        setBlueprint(claim.steps);
        return;
      }
      setTemplate(await getNoteTemplate());
      setPhrases(await getCannedPhrases());
      setBlueprint(await getChecklistBlueprint());
    }

    void load();
  }, [claim]);

  const phraseMap = useMemo(
    () => Object.fromEntries(phrases.map((phrase) => [phrase.checklistItemKey, phrase.canned])),
    [phrases],
  );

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
    const updated = await updateCannedPhrase(itemKey, value);
    setPhrases([...updated]);
    setSavedMessage("Saved checkbox phrase update for all claims.");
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
        setPhrases(await getClaimPhrases(claim.id, updatedClaim.steps));
        onClaimUpdated?.(updatedClaim);
      }
      setNewItems((current) => ({ ...current, [stepKey]: "" }));
      setSavedMessage(`Added a new checklist checkbox to this claim's ${stepKey} section.`);
      return;
    }

    const nextBlueprint = await addChecklistItem(stepKey, label);
    setNewItems((current) => ({ ...current, [stepKey]: "" }));
    setBlueprint(nextBlueprint);
    setPhrases(await getCannedPhrases());
    setSavedMessage(`Added a new checklist checkbox to ${stepKey}.`);
  }

  async function handleRemoveItem(stepKey: ClaimStepKey, itemKey: string) {
    if (claim) {
      const updatedClaim = await removeClaimChecklistItem(claim.id, stepKey, itemKey);
      if (updatedClaim) {
        setBlueprint(updatedClaim.steps);
        setPhrases(await getClaimPhrases(claim.id, updatedClaim.steps));
        onClaimUpdated?.(updatedClaim);
      }
      setSavedMessage("Removed checklist checkbox from this claim only.");
      return;
    }

    setBlueprint(await removeChecklistItem(stepKey, itemKey));
    setPhrases(await getCannedPhrases());
    setSavedMessage("Removed checklist checkbox from the global template.");
  }

  return (
    <div className={`wizard-shell ${embedded ? "wizard-shell-embedded" : ""}`}>
      <div className="panel wizard-nav">
        <h3 style={{ marginTop: 0 }}>{embedded ? "Claims setup" : "Claim Checkpoints"}</h3>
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
          <strong>{embedded ? "Tied directly to claims" : "How to use this page"}</strong>
          <div className="muted" style={{ marginTop: 6 }}>
            Flip through each checkpoint, adjust the sentence for each checkmark, and keep the generated note aligned to the workflow adjusters actually use.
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
                    : "Edit the canned language that should appear across all claims when this checkpoint item is checked."}
                </div>
              </div>
              <span className="muted">{activeStep.items.length} checkmarks</span>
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
                    <button
                      type="button"
                      className="symbol-button"
                      title="Remove checkmark"
                      onClick={() => void handleRemoveItem(activeStep.key, item.key)}
                    >
                      -
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={phraseMap[item.key] ?? ""}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPhrases((current) => {
                        const existing = current.find((phrase) => phrase.checklistItemKey === item.key);
                        if (!existing) {
                          return [...current, { lossType: "all", checklistItemKey: item.key, canned: value }];
                        }
                        return current.map((phrase) =>
                          phrase.checklistItemKey === item.key ? { ...phrase, canned: value } : phrase,
                        );
                      });
                    }}
                    onBlur={(event) => void savePhrase(item.key, event.target.value)}
                  />
                  <div className="muted" style={{ marginTop: 8 }}>
                    {isClaimScoped ? "Claim-specific" : "Global"} note output: {phraseMap[item.key] ?? "No phrase saved yet."}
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
                  : "New checkmarks added here become available across the claims workflow, not just one file."}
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
            </div>
          </div>
        ) : null}

        {!template && !activeStep ? <div className="card">Loading customization wizard...</div> : null}
      </div>
    </div>
  );
}
