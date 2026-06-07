# Auth And Role Roadmap

## Product split

- `Dashboard`, `Intake`, `Claims`, and `Claims Browser` are adjuster workspaces.
- `Manager` is the team-overview workspace.
- Managers shape downstream guidance, reminders, thresholds, and benchmark data.
- Adjusters consume that guidance and work the claim.

## Current baseline

- The frontend now supports named mock workspace profiles for multiple adjusters and a manager.
- The backend seed now includes multiple adjusters plus a manager and admin.
- The backend identity model now tracks:
  - `userType`
  - `teamId` / `teamName`
  - `managerUserId`
  - employee code / external subject placeholders
  - hybrid auth readiness for mock plus future SSO
- Platform settings already track:
  - identity mode
  - supported identity providers
  - workspace feature visibility
  - client-controlled deployment posture

## Next auth milestones

1. Add a real session endpoint for current user identity.
2. Replace local mock profile switching with backend-backed login state.
3. Add team directory sync from:
   - Okta
   - Windows identity
   - SAML / carrier identity provider
4. Add role enforcement by route and feature:
   - adjuster
   - manager
   - admin
5. Add adjuster ownership on claims instead of temporary derived team assignment.

## Team-overview goals

- Managers should be able to:
  - sort by adjuster
  - compare handling time and quality
  - see who has more files needing review
  - publish reminders and manager guidance
- Managers should not be the primary user of the adjuster dashboard.

## Login-ready principle

The UI should keep working with mock identities today, but all new role-sensitive behavior should be written so it can later resolve from a real identity provider with minimal redesign.

## Current backend-ready shape

- `auth/bootstrap` is now designed to return:
  - current session user
  - full organization directory
  - visible users for the current actor
  - team summary data
- Managers now have a direct adjuster tree in seed data.
- Adjusters only need their own identity plus their manager link to load a realistic workspace.
- This sets up the future path for:
  - Okta subject mapping
  - Windows login mapping
  - SAML identity mapping
  - claim assignment by logged-in adjuster
  - manager dashboard rollups by team
