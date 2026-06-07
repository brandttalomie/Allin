# V3 Architecture Blueprint

## Core Product Modules

### 1. Dashboard Module
- Open claims overview
- KPI tiles
- In-trouble claim logic
- Featured claims
- Time-to-pay trend

### 2. Intake Module
- FNOL wizard
- Field validation
- Quick-reference sheet generation
- Initial claim review note generation
- Claim creation handoff

### 3. Claim Workspace Module
- Checklist steps
- Step notes
- Progress scoring
- Milestone actions
- Pinned notes
- Action items
- Closure and reopen flow
- Generated file note

### 4. Customization Module
- Global note phrasing
- Claim-specific note phrasing overrides
- Checkbox fallback phrase library

### 5. Manager Controls Module
- SLA thresholds
- Stoplight colors
- Featured claim controls
- Manager hints by loss type and step
- Operational exceptions
- Positive and negative driver imports

## System Layers

### Frontend
- React app
- Route-based modules
- Shared design system
- API-driven state

### Backend
- Auth module
- Claims module
- Workflow module
- Notes module
- Customization module
- Manager module
- Imports module
- Audit module

### Database
- PostgreSQL
- Organization-scoped data
- Audit tables
- Settings tables

## V3 Frontend Route Map

- `/dashboard`
- `/intake`
- `/claims`
- `/claims/:claimId`
- `/customization`
- `/manager`

## Backend Domain Boundaries

### Auth
- login
- logout
- session
- password reset

### Claims
- create claim
- update summary
- update status
- close claim
- reopen claim
- claim list
- claim detail

### Workflow
- checklist state
- progress scoring
- milestone state
- in-trouble evaluation

### Notes
- generate ICR note
- generate claim file note
- save note phrasing overrides

### Manager
- thresholds
- hints
- featured claims
- operational exceptions

### Imports
- positive driver import
- negative driver import
- parse results
- saved import history

### Audit
- change history
- actor tracking
- before/after values for governed actions

## Non-Negotiable Enterprise Rules
- All records must be scoped by `organizationId`.
- Permissions must be enforced on the backend.
- Claim closure and reopen actions must be audited.
- Manager-only controls must never be editable from handler routes.
- Generated notes must be reproducible from stored claim state.
