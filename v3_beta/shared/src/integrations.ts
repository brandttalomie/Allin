export type ExternalSystemType = "claims_core" | "policy_admin" | "document" | "billing" | "analytics";

export interface ExternalFieldMapping {
  sourceField: string;
  targetField: string;
  required: boolean;
  transform?: "date" | "currency" | "string" | "number" | "boolean" | "enum";
  notes?: string;
}

export interface ExternalClaimAdapterDefinition {
  id: string;
  name: string;
  vendor: string;
  systemType: ExternalSystemType;
  description: string;
  supportedEntities: string[];
  supportsPush: boolean;
  supportsPull: boolean;
  fieldMappings: ExternalFieldMapping[];
  noteSyncMode?: "none" | "import_only" | "export_only" | "bidirectional_ready";
  noteSyncTargets?: string[];
  noteSyncSummary?: string;
}

export type WorkspaceArea = "adjuster" | "manager" | "shared";

export interface FutureWorkspaceTabDefinition {
  id: string;
  label: string;
  area: WorkspaceArea;
  route: string;
  description: string;
  enabledByDefault: boolean;
  dataDependencies: string[];
}

export interface CollaborationWorkflowDefinition {
  id: string;
  label: string;
  ownerArea: WorkspaceArea;
  description: string;
  inputs: string[];
  outputs: string[];
}

export interface FileNoteWorkflowDefinition {
  id: string;
  label: string;
  sourceSignals: string[];
  outcome: string;
}

export interface ClaimSystemNoteBridgeDefinition {
  id: string;
  systemId: string;
  systemLabel: string;
  strategy: "single-entry-export" | "single-entry-import" | "bi-directional-ready";
  sourceOfTruth: "allin" | "external" | "shared";
  noteEntryPoint: string;
  exportTargets: string[];
  readTargets: string[];
  readinessStage: "planned" | "foundation-ready" | "integration-next";
  claimKeyMapping: string[];
  notePayloadFields: string[];
  auditRequirements: string[];
  operationalGoal: string;
}

export interface AdjusterToolkitDefinition {
  id: string;
  label: string;
  route: string;
  primaryJob: string;
  adjusterValue: string;
  managerValue: string;
  backendSignals: string[];
}

export interface SaasOperatingBlueprint {
  tenancyModel: string;
  collaborationPrinciples: string[];
  adjusterOutcomes: string[];
  managerOutcomes: string[];
  adjusterToolkit: AdjusterToolkitDefinition[];
  futureTabs: FutureWorkspaceTabDefinition[];
  collaborationWorkflows: CollaborationWorkflowDefinition[];
  fileNoteWorkflows: FileNoteWorkflowDefinition[];
  claimNoteBridges: ClaimSystemNoteBridgeDefinition[];
}
