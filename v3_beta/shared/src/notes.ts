import type { ClaimStepItemKey, LossType } from "./claims";

export interface NoteTemplate {
  intro: string;
  transition: string;
  closing: string;
}

export interface CannedPhrase {
  lossType: LossType | "all";
  checklistItemKey: ClaimStepItemKey;
  canned: string;
}

export interface GeneratedNoteResponse {
  note: string;
}
