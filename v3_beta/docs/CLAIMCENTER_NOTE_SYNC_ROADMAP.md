# ClaimCenter Note Sync Roadmap

## Core Goal
AllIn should move toward a `write once` claim-note model.

The adjuster should be able to:
- work the checklist in AllIn
- generate the file note in AllIn
- polish the note in AllIn
- send that note into the carrier claim system later without retyping it

## Guidewire / ClaimCenter Direction
Guidewire ClaimCenter is the clearest future integration target for this behavior.

The practical future-state is:
- AllIn remains the adjuster workflow surface
- AllIn assembles the structured file note from checklist, step notes, pinned notes, and action items
- ClaimCenter receives the finished note payload and stores it on the claim record or activity history

## What Was Added Now
The platform now has explicit integration contracts for note-sync readiness:
- adapter-level note sync metadata on external claim adapters
- a dedicated claim note bridge model
- a backend endpoint for claim note bridge definitions

Relevant files:
- [integrations.ts](/C:/Users/brand/Desktop/AllIn/v3_beta/shared/src/integrations.ts)
- [integrations.service.ts](/C:/Users/brand/Desktop/AllIn/v3_beta/backend/src/modules/integrations/integrations.service.ts)
- [integrations.controller.ts](/C:/Users/brand/Desktop/AllIn/v3_beta/backend/src/modules/integrations/integrations.controller.ts)

## What Must Exist Before Real Sync
1. Stable external claim identifiers per tenant
2. Per-tenant adapter settings and credentials
3. Outbound note payload mapping
4. Sync status and audit log history
5. Duplicate-note protection
6. Conflict handling if an external note is edited after export

## Recommended Rollout
1. Keep AllIn as the source note editor
2. Add external claim id storage to claims
3. Add outbound note export records
4. Add tenant-specific Guidewire adapter config
5. Add one-way export into ClaimCenter first
6. Only then consider partial readback or bi-directional behavior

## Product Principle
Do not redesign the adjuster UX around the external system.
The integration should protect the AllIn workflow, not force the adjuster back into double entry.
