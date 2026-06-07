# AllIn V3 Progress Log

## Purpose

This file is the running record of what has been meaningfully advanced in V3.

Use it to track:
- major completed features
- major UX shifts
- backend architecture milestones
- known gaps that still need attention
- what should be demo-ready vs what is still prototype behavior

## Current State Snapshot

### Frontend
- Dashboard is now more role-aware and more operationally focused.
- Claims workflow is the core working surface and continues to improve around checklist execution.
- Manager view is moving toward a real team command center.
- Sandbox mode is more useful and more visibly different between runs.
- Dashboard layout customization exists and is user-specific.
- Team Wizard now exists on Manager Overview and can evolve into real adjuster selection.

### Backend
- Backend compiles and has real module boundaries.
- Multi-tenant platform seed/state foundation exists.
- Claims, Dashboard, Manager, Auth, and Integrations modules are present.
- Audit logging exists at the service layer.
- Shared contracts are expanding to support team identity and platform settings.
- Platform is still in-memory, but the architecture is now moving toward a persistent SaaS-ready model.

### UX / Product Direction
- Strongest remaining UX opportunities:
  - dashboard hierarchy
  - claims workspace simplification
  - manager overview consolidation
  - header reduction and cleanup

## Most Recent Milestones

### Completed recently
- Re-centered the Claims workspace around the protected core workflow: checklist execution and checklist-phrase canned output are now called out explicitly so later UX passes do not bury them.
- Added a structured Figma prompt-and-handoff system so Figma outputs can be normalized into implementation-ready frontend work instead of staying as loose visual ideas.
- Added a formal Figma + GitHub product design workflow so future dashboard and manager design passes can be explored in Figma and handed off more cleanly into code.
- Header and brand system were overhauled so the logo blends into the product shell more naturally.
- A broader branding pass aligned nav, panels, pills, buttons, and dashboard tool cards to a more marketable SaaS palette.
- Dashboard tools can now be collapsed directly from the live dashboard instead of only through the layout editor.
- Claims, Dashboard, Intake, and Claims Browser now reinforce the current adjuster desk more clearly when switching workspace profiles.
- Claims Browser and Claims left rail now show stronger desk-level scanning cues like open/starred/watch counts and adjuster assignment visibility.
- Manager Dashboard now carries selected-adjuster context more cleanly into team overview and adjuster note targeting.
- Dashboard hierarchy refocused toward reminders, starred files, and needs review.
- `Action Focus` replaced the weaker dashboard `Customer Voice Mix` card.
- Team Wizard added to Manager Overview with imported-reviewer-first logic and demo adjuster fallback.
- User-vs-team month range logic fixed to use manager-uploaded data chronologically.
- Comparison charts now use more card surface without increasing card size.
- Manager is now more explicitly split toward team and adjuster oversight, while the dashboard remains adjuster-facing.
- Team-directory and platform identity groundwork now exists in the backend for future login and SSO work.
- Training planning is now being documented as a product layer, including feature mapping and AI demo-video prompt templates.
- Future adjuster activity / claim-presence tracking has now been documented as a rollout-prep concept, but not implemented.
- Backend now has a stronger login-ready foundation with team-directory, workspace bootstrap, and claim ownership support.

### Reliability
- Frontend build passing
- Backend build passing
- Local preview expected at `http://127.0.0.1:4173`

## Known Active Gaps

### Product
- Claims customization still competes visually with workflow execution.
- Manager `Overview` is improved but still has room to become a stronger control room.
- Training/onboarding flows are not yet surfaced inside the product.

### Engineering
- Backend still uses in-memory state.
- Frontend bundle is large and should eventually be code-split.
- Real RBAC enforcement and persistent auth/session handling still need to be hardened.
- Backend contracts are now better aligned to future real login, adjuster ownership, and manager team oversight, but the frontend is still using local preview-state services in many places.

## Next Logical Build Areas

1. Claims workspace simplification
2. Header and brand shell cleanup
3. Backend team directory and platform settings endpoints
4. Training and onboarding tools inside Manager / Dashboard
5. Persistent storage layer under platform state

## Training / Demo Track

- [TRAINING_TOOLS_ROADMAP.md](C:/Users/brand/Desktop/AllIn/v3_beta/docs/TRAINING_TOOLS_ROADMAP.md) now carries the broader training-system direction.
- [TRAINING_FEATURE_MAP.md](C:/Users/brand/Desktop/AllIn/v3_beta/docs/TRAINING_FEATURE_MAP.md) maps product areas to future training and demo value.
- [AI_DEMO_VIDEO_PROMPTS.md](C:/Users/brand/Desktop/AllIn/v3_beta/docs/AI_DEMO_VIDEO_PROMPTS.md) now stores copyable prompt starters for future AI-generated demonstration videos.
- [ADJUSTER_ACTIVITY_TRACKING_ROADMAP.md](C:/Users/brand/Desktop/AllIn/v3_beta/docs/ADJUSTER_ACTIVITY_TRACKING_ROADMAP.md) prepares the future design for Converge-style claim presence and adjuster activity awareness.
