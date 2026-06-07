# SaaS Licensing And Access Plan

## Current direction
AllIn should evolve as a multi-tenant SaaS product where:
- adjusters use `Dashboard`, `Intake`, `Claims`, and `Claims Browser`
- managers use `Manager Dashboard` to oversee teams, set guidance, and shape what adjusters see
- access is granted at the tenant level after commercial approval or payment confirmation

## What was added in this pass
- shared commercial contracts for plans, tenant license state, access requests, and provisioning journey
- backend commercial module with access-portal, license-summary, access-request creation, and activation endpoints
- tenant seed state now includes:
  - license plans
  - license summary
  - access requests
  - commercial-ready platform settings
- frontend `Access` route now models:
  - requesting a workspace
  - selecting a plan
  - seat count
  - post-payment provisioning status
  - what the manager should receive once access is granted

## SaaS model to keep building toward

### 1. Commercial funnel
- buyer requests access
- plan and seat range are selected
- payment or invoice approval is recorded
- tenant moves into provisioning
- manager receives workspace URL and onboarding instructions
- manager invites adjusters

### 2. Tenant provisioning
Provisioning should create:
- tenant record
- workspace URL
- platform settings
- initial manager identity shell
- license summary
- seat limit and invitation policy

### 3. Access after payment
After payment is verified, the manager should receive:
- workspace URL
- sign-in instructions
- identity configuration path
- seat count and plan summary
- invite flow for adjusters
- quick-start onboarding and training links

### 4. Login future state
Keep support for:
- mock login
- Okta
- Windows login
- SAML

The likely production flow is:
- tenant chooses identity mode during provisioning
- users are mapped by email or external subject
- access is allowed only for active licensed users within seat policy

### 5. Enforcement model
Future enforcement should happen in the backend:
- tenant status gates access
- suspended or past-due tenants lose workspace access
- seat limits block new invites
- manager/admin roles control invitation rights
- audit logs record provisioning, invites, and access changes

## Frontend future state

### Public / commercial surface
Likely separate from the main app shell later:
- product overview
- pricing / plan selection
- request access / checkout
- provisioning status
- login handoff

### In-product admin/commercial surface
Manager or admin only:
- seat usage
- invite users
- identity mode
- tenant status
- renewal and payment state

## Backend next steps
1. Persist license and access-request state in database-backed storage.
2. Introduce tenant-scoped invitation records.
3. Add seat-limit enforcement and invite acceptance.
4. Add payment-webhook-ready status transitions.
5. Add tenant middleware so all requests are explicitly tenant-scoped.
6. Add access guard that checks tenant status plus user status.

## Product principle
The app should feel like:
- a fast claims operating system for adjusters
- a team oversight system for managers
- a licensable, controlled tenant product for buyers and admins

The commercial flow should support the product, not distract from it.
