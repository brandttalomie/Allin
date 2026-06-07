# ClaimCenter-Ready Foundation

This V3 pass adds two foundations that make AllIn more competitive with enterprise claims platforms and more realistic for future carrier deployment.

## 1. External Claims-System Integration Contract

AllIn now has a shared integration contract in:

- `shared/src/integrations.ts`
- `backend/src/modules/integrations`

This gives the platform a normalized way to describe:

- external claims-core adapters
- supported entities
- push/pull capability
- field mappings from carrier systems into AllIn

That matters because the long-term product cannot assume a single source system. Different carriers may come from:

- Guidewire ClaimCenter
- Duck Creek
- a custom warehouse
- a policy admin platform
- document or payment systems

Instead of hardcoding to one vendor, AllIn now has a catalog model that can evolve into:

- adapter-specific ETL
- scheduled sync jobs
- on-prem/private-cloud connectors
- client-by-client mapping configuration

## 2. Future Tab Registry

The frontend navigation is no longer hardcoded directly in the router.

Current registry:

- `frontend/src/app/navigation.ts`

This allows future tabs to be introduced with:

- role-aware visibility
- feature gating
- cleaner SaaS rollout by client

Future tabs already scaffolded conceptually:

- `Policy`
- `Documents`
- `Payments`
- `QA Audit`

These are not enabled yet, but they now have a proper place in the product model.

## Why this matters against ClaimCenter-style products

To compete with platforms like ClaimCenter, AllIn needs to behave less like a fixed workflow demo and more like an orchestration layer that can sit on top of client-owned systems.

That means:

- workflow UI should stay modular
- carrier data should map into stable internal contracts
- new tabs should plug in without rewriting navigation
- the backend should expose integration surfaces before deep coupling

## Recommended next build slices

1. Add persistent integration settings storage
2. Add tenant-level feature flags for future tabs
3. Add a normalized claim ingestion pipeline
4. Add external document and payment entity models
5. Add API-backed tab metadata so navigation can become tenant-configurable
