# Access Gate And Role Rollout

## Current scaffold
AllIn now has a pre-app entry model:
- `/login` is the front door
- `/access` is the standalone commercial access program
- the main product shell only opens after the user is authenticated and access is active

## Current behavior
- adjusters and managers sign in from the entry portal using login name resolution
- role determines which navigation and workspace views they receive
- access can be modeled as:
  - active
  - payment pending
  - provisioning
- `Access` is no longer part of the in-app nav
- the entry page is now oriented around a future directory / Okta-style username flow instead of a visible profile chooser

## Product intent
The product should eventually behave like this:
1. buyer or admin requests access
2. payment or commercial approval is confirmed
3. tenant is provisioned
4. manager receives workspace URL and onboarding instructions
5. manager invites adjusters
6. employees sign in through tenant-approved identity flow
7. backend enforces tenant status, seat policy, and role access

## Authentication future state
Planned identity modes:
- Okta
- Windows login
- SAML
- mock login only for demo and sandbox

### Intended sign-in model
- user enters or is resolved from corporate login name
- identity provider returns the matched subject or username
- backend resolves tenant, role, manager relationship, and access status
- the user is routed directly into adjuster or manager workspace
- VPN / corporate network presence can become a confidence signal, but should not replace identity and access checks

## Access enforcement future state
Enforcement should live in backend guards and tenant middleware:
- tenant status must be active
- user must be active or invited/accepted
- role determines navigation and route access
- manager-only tools remain protected
- suspended or unpaid tenants should be blocked before workspace load

## Next technical steps
1. Replace frontend mock sign-in with backend auth/bootstrap calls.
2. Add invitation records and acceptance flow.
3. Add tenant seat-limit enforcement.
4. Add payment-webhook status transitions.
5. Add route guards backed by real session tokens instead of local demo session state.
