# ALLin Mobile And Tablet Figma Master Prompt

## Purpose

Use this prompt as the master design brief for creating the next-generation phone and tablet product interfaces for ALLin.

This brief is intentionally written so phone and tablet do not become scaled copies of desktop.

Phone should become a field execution tool.
Tablet should become an operational review workbench.

## Copyable Prompt

```text
Design a mobile and tablet product interface for ALLin, an enterprise insurance claims workflow platform.

Important:
Do not make the phone and tablet versions feel like scaled copies of each other.
They should feel purpose-built for their device.
Phone should feel field-first, fast, vertical, thumb-friendly, and capture-oriented.
Tablet should feel review-first, split-pane, richer, and operationally broader.

Product context:
ALLin is a claims workflow platform for insurance adjusters and managers.
The core purpose of the product is:
1. executing a claim checklist
2. customizing canned checklist phrases
3. generating file notes
4. reviewing claim quality, reminders, metrics, and customer feedback
5. capturing and organizing field photos for exportable photo reports

Core product principles:
- checklist-centered workflow is protected and must remain primary
- canned phrase customization supports generated file-note output
- users need faster claim handling with less friction
- enterprise SaaS feel, but highly usable in the field
- blue-led trust palette with restrained maroon and muted yellow/green for state
- light mode and dark mode must both feel intentional and readable
- strong accessibility and high scanability
- low clutter, low wasted space, minimal negative space

Design systems direction:
- premium enterprise SaaS
- calm, trustworthy, modern
- glassmorphic surfaces only where helpful, not excessive
- bold but implementation-friendly
- avoid generic startup purple dashboards
- avoid overdecorated gradients that are hard to implement
- use reusable components and Auto Layout
- define states: default, hover, active, selected, loading, empty, collapsed, completed
- all designs must be implementation-friendly in React + CSS

Current product modules already built:
1. Dashboard
2. Intake
3. Claims
4. Photos
5. Manager Dashboard
6. Access / Request Access / Developer View
7. Floating compact header
8. Sandbox mode
9. Developer mode with mobile preview

Navigation now:
- Dashboard
- Intake
- Claims
- Photos
- Manager Dashboard

Protected core workflow:
Claims workspace must always keep the checklist, phrase logic, and generated file note central.

What already exists in the product:
Dashboard:
- KPI strip
- Overall claims health
- Operational snapshot
- Team reminders
- Starred claims
- Needs review
- User vs team
- Customer satisfaction trend
- Word clouds
- Action focus
- drag and drop dashboard tool customization
- minimize/collapse tools

Claims workspace:
- claim-focused working page
- claim checklist is the center
- pinned notes
- action plan
- generated file note
- complete claim action
- focus mode that reduces view to the claim name/number and checklist, but still keeps generate file note and complete claim available
- inline task completion behavior
- reduced redundancy and reduced header noise

Intake:
- smart defaults
- progressive disclosure
- autosave draft behavior
- simplified friction-reduced intake flow

Photos tool:
- mobile-first field photo capture
- upload photos directly from phone
- dictate notes per photo
- quick categories for claim photo labeling
- grouped photo organization
- standardized exportable photo report
- baseline export format is 4 photos per page
- report layout puts photo on left and dictated text above/right
- adjustable photos-per-page
- designed for adjusters in the field, then desktop report generation later
- linked directly to live claims from the Claims page
- top claim preview should show simple file information before photo input begins
- below the claim preview is where large photo upload and claim photo report notes happen

Manager / developer / access tools:
- request access wizard
- developer dashboard for accounts, revenue, payments, access control, revoked users
- sandbox-generated payments and revenue metrics
- admin/developer-facing access management
- mobile preview / dev mode exists in the shell

Need from you:
Create two distinct interface systems:
1. Phone interface
2. Tablet interface

PHONE INTERFACE GOALS:
- built for adjusters in the field
- optimized for one-handed use
- primary workflows:
  - open assigned claim
  - run checklist
  - dictate notes
  - capture photos
  - review generated file note
  - complete claim
- use bottom navigation, sticky actions, and strong thumb zones
- minimal secondary analytics
- prioritize speed, capture, and checklist completion
- surface only the most relevant information
- use large touch targets minimum 44x44
- use swipe gestures where useful
- use bottom sheets instead of centered modals
- create a mobile-first Photos experience that feels native to field work
- Focus Mode on mobile should feel almost like a dedicated checklist app
- make Claims and Photos the strongest mobile experiences

TABLET INTERFACE GOALS:
- built for broader in-field review and desk-light operational use
- can support split panes, side panels, slide-overs, contextual detail panes
- primary workflows:
  - review claim details alongside checklist
  - compare notes and generated file note
  - review grouped photos with dictated notes
  - browse and sort claims more comfortably
  - view more dashboard insight than on phone
- should feel substantially different from phone:
  - more two-column or three-region layouts
  - richer overview surfaces
  - better multi-panel navigation
  - more visible context without sacrificing clarity

Required screens to design for both phone and tablet:
1. Dashboard
2. Claims Workspace
3. Intake
4. Photos Tool
5. Manager Dashboard
6. Access / Request Access
7. Developer View
8. Floating compact navigation/header equivalent for each device class

For each screen, define:
- primary user goal
- primary actions
- information hierarchy
- navigation pattern
- persistent controls
- hidden / collapsible controls
- empty states
- loading states
- success states

Must-show workflows:
1. Claim checklist completion flow
2. Phrase-customization-aware file note generation flow
3. Photo capture + dictated note + export flow
4. Complete claim flow
5. Request access / payment / developer access management flow
6. Sandbox / developer preview controls
7. Dashboard review flow

PHONE-SPECIFIC PATTERNS TO EXPLORE:
- bottom nav
- sticky bottom action tray
- collapsible claim summary header
- quick checklist step cards
- photo capture queue
- voice-note action dock
- slide-up generated file note panel
- gesture-friendly recent claims or open claims access
- compact status chips and progress bars

TABLET-SPECIFIC PATTERNS TO EXPLORE:
- split-pane claims workspace
- left navigation rail with right detail panel
- photo gallery plus note inspector
- dashboard with denser modular cards
- more visible developer metrics
- larger review surfaces for manager and access tools
- easier cross-checking between claim summary, checklist, and generated note

Visual requirements:
- cohesive with current ALLin direction
- premium enterprise claims software
- strong visual hierarchy
- very readable in both modes
- no oversized empty space
- no repeated information
- minimize redundancy
- keep only relevant controls visible
- clear color meaning:
  - muted yellow = pending / waiting
  - green = completed / healthy
  - maroon/red = urgent / destructive / overdue
  - blue = primary system action / trust / navigation
- icons must be consistent and meaningful

Output requirements:
Provide:
1. one full phone design system direction
2. one full tablet design system direction
3. component list for both
4. navigation model for both
5. claims workspace architecture for both
6. photos-tool architecture for both
7. dashboard architecture for both
8. notes about what is shared across devices and what is intentionally different
9. implementation notes for React/CSS handoff
10. named components and variants

Critical instruction:
Do not simply scale desktop down.
Phone and tablet should feel like different products within the same design system.
Phone = field execution tool.
Tablet = operational review and guided workbench.

Final output format:
- Phone direction
- Tablet direction
- Shared design tokens
- Shared components
- Screen-by-screen breakdown
- Interaction states
- Handoff notes for engineering
```

## Directional Notes For Next Iteration

Use these as the next places to refine once Figma returns concepts:

- Phone Claims should prioritize checklist speed over claim detail density.
- Phone Photos should feel closest to a native field capture app.
- Tablet Claims should become a split-pane review workbench.
- Tablet Photos should show gallery plus dictated-note inspector.
- Dashboard should be lighter and simpler on phone, denser and more comparative on tablet.
- Developer View should be far more operational on tablet than on phone.
- Access flows should be short and guided on phone, broader and more transparent on tablet.

## Engineering Translation Notes

When a Figma concept comes back, implementation will likely touch:

- `frontend/src/app/router.tsx`
- `frontend/src/app/navigation.ts`
- `frontend/src/modules/dashboard/`
- `frontend/src/modules/claims/`
- `frontend/src/modules/intake/`
- `frontend/src/modules/photos/`
- `frontend/src/modules/access/`
- `frontend/src/modules/manager/`
- `frontend/src/styles.css`

## Keep Protected

- Claims checklist stays central.
- Generated file note stays tightly tied to checklist and phrase logic.
- Photos must stay claim-linked.
- Mobile should prioritize field execution.
- Tablet should prioritize review and guided workbench behavior.
