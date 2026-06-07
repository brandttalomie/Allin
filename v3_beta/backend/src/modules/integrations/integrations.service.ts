import { Injectable } from "@nestjs/common";
import type {
  AdjusterToolkitDefinition,
  ClaimSystemNoteBridgeDefinition,
  CollaborationWorkflowDefinition,
  ExternalClaimAdapterDefinition,
  FileNoteWorkflowDefinition,
  FutureWorkspaceTabDefinition,
  SaasOperatingBlueprint,
} from "../../../../shared/src";

const adapterCatalog: ExternalClaimAdapterDefinition[] = [
  {
    id: "guidewire-claimcenter",
    name: "ClaimCenter Claim Feed",
    vendor: "Guidewire",
    systemType: "claims_core",
    description: "Normalized claim, exposure, reserve, and activity mappings for core claims-system ingestion.",
    supportedEntities: ["claim", "policy", "insured", "activity", "payment", "reserve", "note"],
    supportsPush: true,
    supportsPull: true,
    noteSyncMode: "bidirectional_ready",
    noteSyncTargets: ["ClaimCenter note stream", "activity history", "claim-level note feed"],
    noteSyncSummary: "Designed so AllIn file notes can become the structured source note and sync into ClaimCenter without re-entry later.",
    fieldMappings: [
      { sourceField: "claimNumber", targetField: "claimNumber", required: true, transform: "string" },
      { sourceField: "insured.displayName", targetField: "insuredName", required: true, transform: "string" },
      { sourceField: "loss.date", targetField: "lossDate", required: true, transform: "date" },
      { sourceField: "policy.inceptionDate", targetField: "policyInceptionDate", required: true, transform: "date" },
      { sourceField: "claim.state", targetField: "status", required: true, transform: "enum" },
    ],
  },
  {
    id: "duck-creek-claims",
    name: "Duck Creek Claims Feed",
    vendor: "Duck Creek",
    systemType: "claims_core",
    description: "Carrier-facing claims data contract aligned to AllIn workflow, analytics, and manager oversight modules.",
    supportedEntities: ["claim", "coverage", "contact", "inspection", "payment", "task"],
    supportsPush: true,
    supportsPull: true,
    noteSyncMode: "export_only",
    noteSyncTargets: ["claim notes", "activity stream"],
    noteSyncSummary: "Ready for single-entry note export once claim and note identifiers are normalized by tenant.",
    fieldMappings: [
      { sourceField: "claim.id", targetField: "claimNumber", required: true, transform: "string" },
      { sourceField: "loss.noticeDate", targetField: "notificationDate", required: true, transform: "date" },
      { sourceField: "primaryContact.phone", targetField: "phone", required: false, transform: "string" },
      { sourceField: "property.address", targetField: "address", required: false, transform: "string" },
    ],
  },
  {
    id: "generic-warehouse",
    name: "Generic Carrier Warehouse",
    vendor: "Client Owned",
    systemType: "analytics",
    description: "Bulk historical feed for quality, NPS, and dashboard benchmarking without exposing external UI coupling.",
    supportedEntities: ["qualityReview", "survey", "managerComment", "customerComment"],
    supportsPush: false,
    supportsPull: true,
    fieldMappings: [
      { sourceField: "quality_score", targetField: "qualityScore", required: true, transform: "number" },
      { sourceField: "manager_comment", targetField: "managerComment", required: true, transform: "string" },
      { sourceField: "nps_score", targetField: "npsScore", required: true, transform: "number" },
      { sourceField: "customer_comment", targetField: "customerComment", required: true, transform: "string" },
      { sourceField: "period_label", targetField: "monthLabel", required: true, transform: "string" },
    ],
  },
];

const claimNoteBridges: ClaimSystemNoteBridgeDefinition[] = [
  {
    id: "guidewire-claimcenter-note-bridge",
    systemId: "guidewire-claimcenter",
    systemLabel: "Guidewire ClaimCenter",
    strategy: "single-entry-export",
    sourceOfTruth: "allin",
    noteEntryPoint: "Generated file note in the Claims workspace",
    exportTargets: ["ClaimCenter claim note", "ClaimCenter activity history"],
    readTargets: ["Existing external notes for claim context", "External activity notes for audit comparison"],
    readinessStage: "foundation-ready",
    claimKeyMapping: ["organizationId", "claimNumber", "assignedUserId", "externalClaimId"],
    notePayloadFields: ["stepKey", "generatedParagraphs", "polishedNote", "createdAt", "actorUserId", "claimType", "nextAction"],
    auditRequirements: ["Outbound sync status", "Last exported note id", "Per-tenant adapter logs", "No duplicate export on re-polish"],
    operationalGoal: "Adjusters write the note once in AllIn and do not re-key the same file note into ClaimCenter later.",
  },
  {
    id: "generic-claim-note-bridge",
    systemId: "generic-warehouse",
    systemLabel: "Generic Carrier Claims Store",
    strategy: "bi-directional-ready",
    sourceOfTruth: "shared",
    noteEntryPoint: "AllIn note assembly service with adapter-specific export rules",
    exportTargets: ["External note API", "External task/activity log"],
    readTargets: ["Historical claim notes", "Imported manager review commentary"],
    readinessStage: "integration-next",
    claimKeyMapping: ["organizationId", "claimNumber", "policyNumber"],
    notePayloadFields: ["generatedNote", "polishedNote", "stepNotes", "pinnedNotes", "actionItems", "updatedAt"],
    auditRequirements: ["Tenant adapter audit trail", "Conflict handling policy", "Sync job result state"],
    operationalGoal: "Keep AllIn flexible so a carrier can map the same note workflow into non-Guidewire cores without redesigning the adjuster UX.",
  },
];

const futureTabs: FutureWorkspaceTabDefinition[] = [
  {
    id: "policy",
    label: "Policy",
    area: "shared",
    route: "/policy",
    description: "Carrier policy lookup, coverage snapshot, and inception-change view tied to claim context.",
    enabledByDefault: false,
    dataDependencies: ["policy", "coverage", "insured"],
  },
  {
    id: "documents",
    label: "Documents",
    area: "adjuster",
    route: "/documents",
    description: "Centralized file indexing, generated letters, image intake, and document request workflows.",
    enabledByDefault: false,
    dataDependencies: ["document", "note", "inspection"],
  },
  {
    id: "payments",
    label: "Payments",
    area: "adjuster",
    route: "/payments",
    description: "Payment status, issued amount, reserve context, and exception follow-up tied to workflow milestones.",
    enabledByDefault: false,
    dataDependencies: ["payment", "reserve", "coverage"],
  },
  {
    id: "qa-audit",
    label: "QA Audit",
    area: "manager",
    route: "/qa-audit",
    description: "Dedicated manager review surface for file scoring, audit sampling, and coaching calibration.",
    enabledByDefault: false,
    dataDependencies: ["qualityReview", "managerComment", "task"],
  },
];

const adjusterToolkit: AdjusterToolkitDefinition[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    route: "/dashboard",
    primaryJob: "Start the day with live priorities, reminders, support signals, and workload context.",
    adjusterValue: "See what needs attention first without opening multiple systems.",
    managerValue: "Publish reminders and coaching that show up in the adjuster’s daily operating view.",
    backendSignals: ["claim assignments", "dashboard reminders", "team notes", "review-state visibility"],
  },
  {
    id: "intake",
    label: "Intake",
    route: "/intake",
    primaryJob: "Capture the new loss fast, structure core claim data, and produce a field-ready sheet.",
    adjusterValue: "Move faster than paper intake and start the claim with cleaner data.",
    managerValue: "Standardize what gets captured before the claim moves into live handling.",
    backendSignals: ["claim creation", "assignment defaults", "policy/loss data", "field note preparation"],
  },
  {
    id: "claims",
    label: "Claims",
    route: "/claims",
    primaryJob: "Work the file step by step, update milestones, and generate cleaner file notes from live handling.",
    adjusterValue: "Use one workspace for workflow, pinned notes, action plans, and generated file notes.",
    managerValue: "Guide note quality and claim handling through hints, macros, and review visibility.",
    backendSignals: ["checklist activity", "step notes", "pinned notes", "action plans", "generated file notes"],
  },
  {
    id: "claims-browser",
    label: "Claims Browser",
    route: "/claims-browser",
    primaryJob: "Sort and rank open inventory by timing, support needs, and claim subsets.",
    adjusterValue: "Triage the desk quickly and find the next file that matters most.",
    managerValue: "See how open inventory can be worked more intelligently across the team.",
    backendSignals: ["claim status", "sort criteria", "timing signals", "review-state markers"],
  },
];

const collaborationWorkflows: CollaborationWorkflowDefinition[] = [
  {
    id: "quality-coaching-loop",
    label: "Quality coaching loop",
    ownerArea: "manager",
    description: "Managers ingest review data, identify repeat issues, then publish coaching and reminders that adjusters see before touching the file.",
    inputs: ["quality review uploads", "manager comments", "dashboard reminders", "manager hints"],
    outputs: ["adjuster reminders", "step-level hints", "quality trend context"],
  },
  {
    id: "claim-file-collaboration",
    label: "Claim file collaboration",
    ownerArea: "adjuster",
    description: "Adjusters work checklist steps, notes, and actions while managers guide through hints and review-state visibility rather than editing the claim directly.",
    inputs: ["checklist activity", "pinned notes", "action plans", "manager suggestions"],
    outputs: ["clear next action", "visible support needs", "structured claim history"],
  },
];

const fileNoteWorkflows: FileNoteWorkflowDefinition[] = [
  {
    id: "step-driven-note-assembly",
    label: "Step-driven note assembly",
    sourceSignals: ["completed checklist items", "step notes", "pinned notes", "action plans", "claim-type phrasing"],
    outcome: "Generated file note grouped by claim step so the adjuster can move faster than paper-and-pen handling.",
  },
  {
    id: "manager-guided-note-quality",
    label: "Manager-guided note quality",
    sourceSignals: ["manager hints", "manager suggestions", "quality upload themes"],
    outcome: "Coaching signals shape file-note quality upstream without forcing managers to rewrite adjuster notes directly.",
  },
];

const saasBlueprint: SaasOperatingBlueprint = {
  tenancyModel: "Multi-tenant, client-controlled deployment with team-scoped manager oversight and adjuster-specific workspaces.",
  collaborationPrinciples: [
    "Managers guide through reminders, hints, and review data instead of directly handling adjuster claims.",
    "Adjusters should reach a clean file note from checklist activity faster than paper-and-pen workflows.",
    "Quality and NPS uploads should become coaching and trend signals, not dead reporting artifacts.",
  ],
  adjusterOutcomes: [
    "See only their claims, dashboard, reminders, and note guidance.",
    "Generate structured file notes quickly from live workflow activity.",
    "Know what needs attention next without scanning multiple systems.",
  ],
  managerOutcomes: [
    "Compare adjusters, publish coaching, and tune metrics without editing live claim files.",
    "Ingest uploaded review data and turn it into team guidance.",
    "Operate one manager dashboard across a tree of adjusters.",
  ],
  adjusterToolkit,
  futureTabs,
  collaborationWorkflows,
  fileNoteWorkflows,
  claimNoteBridges,
};

@Injectable()
export class IntegrationsService {
  getAdapterCatalog() {
    return structuredClone(adapterCatalog);
  }

  getFutureTabs() {
    return structuredClone(futureTabs);
  }

  getSaasBlueprint() {
    return structuredClone(saasBlueprint);
  }

  getAdjusterToolkit() {
    return structuredClone(adjusterToolkit);
  }

  getClaimNoteBridges() {
    return structuredClone(claimNoteBridges);
  }
}
