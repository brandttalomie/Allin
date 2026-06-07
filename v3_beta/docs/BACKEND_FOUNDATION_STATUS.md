# Backend Foundation Status

## What Exists Now

The V3 backend has moved from a light stub to a real multi-tenant application foundation.

Implemented modules:

- `PlatformModule`
  - in-memory tenant state
  - seeded organization, users, claims, uploads, hints, metrics, dashboard config
  - audit log service
- `DashboardModule`
  - manager-configured dashboard payload
  - claims, thresholds, analytics config, upload summary, claim flags, trouble claims
- `ClaimsModule`
  - active / stored / deleted claim views
  - create / update / close / reopen / soft delete / restore / permanent delete
  - star toggle
  - inspection / payment milestone updates
  - checklist toggle
  - step notes
  - pinned notes
  - action items
  - generated note endpoint
- `ManagerModule`
  - thresholds
  - manager hints
  - dashboard widget config
  - manager metric definitions
  - upload record storage
  - analytics summary
  - exceptions
  - claim flags
  - manager comments
  - manager tasks
  - audit log access
- `AuthModule`
  - session lookup against seeded users

## SaaS-Oriented Design Choices

The backend is now organized so it can evolve into a licensable SaaS platform:

- Every major call is organization-aware through request context
- Tenant state is separated by `organizationId`
- Manager configuration is stored independently from claim workflow data
- Dashboard payloads are assembled server-side instead of being frontend-only
- Audit entries are recorded for key claim and manager actions
- Dashboard configuration and metric definitions are modeled as first-class resources

## Current API Shape

Primary route groups:

- `/api/auth`
- `/api/dashboard`
- `/api/claims`
- `/api/manager`
- `/api/health`

Request context is currently driven by headers:

- `x-org-id`
- `x-user-id`

If omitted, the backend falls back to seeded preview defaults.

## What This Unlocks Next

Best next integration order:

1. Connect frontend `Manager` page to backend endpoints
2. Connect frontend `Dashboard` page to backend payloads
3. Connect frontend `Claims` page to backend claim actions
4. Replace remaining preview-only frontend state with API clients
5. Add real auth guard + RBAC enforcement
6. Add persistent database layer under platform state

## Recommended Next Backend Slice

The strongest next backend slice is:

- request-scoped auth/session middleware
- RBAC permission checks
- persistent repository layer
- upload ingestion endpoint that accepts parsed records now and raw Excel later
- claim customization endpoints for note templates and checklist definitions

## Important Current Limitation

The backend now has real structure, but storage is still in-memory. This is intentional for V3 beta development speed.

That means the next production-hardening step is:

- PostgreSQL or SQL Server repository layer
- migrations
- organization-scoped persistence
- durable audit table
