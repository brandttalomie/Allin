import { Injectable } from "@nestjs/common";
import type { ExternalClaimAdapterDefinition, FutureWorkspaceTabDefinition } from "../../../../shared/src";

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

@Injectable()
export class IntegrationsService {
  getAdapterCatalog() {
    return structuredClone(adapterCatalog);
  }

  getFutureTabs() {
    return structuredClone(futureTabs);
  }
}
