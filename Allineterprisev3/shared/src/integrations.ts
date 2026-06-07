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
