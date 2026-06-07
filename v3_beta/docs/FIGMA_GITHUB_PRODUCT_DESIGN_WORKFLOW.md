# AllIn Figma + GitHub Product Design Workflow

## Purpose

This document defines how AllIn should use Figma and GitHub together to produce better product design, faster implementation, and cleaner dashboard iteration as the platform grows.

The goal is not just to make prettier screens.

The goal is to create a repeatable design-to-build system that helps us:
- improve dashboard quality
- keep branding cohesive
- reduce wasted redesign work
- make frontend implementation easier
- support future manager and adjuster workflows
- stay aligned with a SaaS product rollout

## Why This Matters

AllIn is no longer just a mock UI. It is becoming:
- a role-aware adjuster workspace
- a manager oversight dashboard
- a SaaS platform with access control, tenant identity, and future external integrations

That means design work has to be structured enough to:
- scale
- be reusable
- map cleanly into React components
- remain consistent across login, dashboard, claims, manager, training, and future marketing materials

## Core Principle

Use Figma to design systems and screens.
Use GitHub to turn those designs into reusable product components and auditable implementation history.

Figma should produce:
- structure
- visual direction
- components
- variants
- states
- token decisions

GitHub should store:
- implementation-ready code
- version history
- handoff decisions
- rollout notes
- the source of truth for what shipped

## Best Operating Model

### 1. Figma is for exploration and system definition

Use Figma for:
- layout exploration
- dashboard composition
- chart design direction
- spacing and hierarchy testing
- light/dark theme validation
- role-specific flows
- component and variant definition

Do not use Figma as the final source of product truth after implementation.

Once a design is approved and built, the source of truth becomes:
- the code
- the token system
- the design documentation

### 2. GitHub is for implementation and product memory

Use GitHub for:
- component architecture
- code review
- branch history
- implementation notes
- design decisions that affect the build
- future rollout tracking

This is especially important because AllIn is evolving toward:
- login-based role access
- manager-to-adjuster team views
- tenant-specific configurations
- future ClaimCenter / Guidewire compatibility

## Recommended Workflow

### Phase 1. Product design brief

Before creating anything in Figma, define:
- the page being improved
- the user role
- the primary action
- what should become more obvious
- what should become less visually heavy
- which UX laws matter most for that page

Use this simple brief structure:

- Page:
- Role:
- Main user goal:
- Main business goal:
- Current problem:
- Desired outcome:
- Must keep:
- Can remove or simplify:
- UX laws to prioritize:

### Phase 2. Figma exploration

Create 2 to 4 directions only.

Do not generate 10 versions.

For each direction, optimize for:
- better hierarchy
- cleaner spacing
- clearer grouping
- lower cognitive load
- implementation realism

The strongest current AllIn use cases for Figma are:
- dashboard visual hierarchy
- manager dashboard structure
- claims workspace organization
- login / access shell
- chart design refinement

### Phase 3. Figma componentization

After direction is chosen, convert the winning concept into reusable components.

Required component groups:
- Topbar
- Side rail
- Navigation pill
- KPI card
- Priority card
- Tool card
- Chart card
- Reminder card
- Claims browser card
- Workflow checklist row
- Wizard step panel
- Empty state
- Upload / intake panel
- Role badge
- Status chip

Each component should have variants where relevant:
- light
- dark
- default
- selected
- hover
- collapsed
- empty
- alert
- positive
- muted

### Phase 4. GitHub implementation

When moving from Figma to code:
- reuse existing React modules first
- map Figma components to actual React components
- avoid implementing decorative concepts that do not improve usability
- prefer CSS and token updates over image-heavy exports

Implementation should follow this structure:
- `frontend/src/components`
- `frontend/src/modules/dashboard`
- `frontend/src/modules/manager`
- `frontend/src/modules/claims`
- `frontend/src/modules/intake`
- `frontend/src/modules/access`
- `frontend/src/brand-tokens.css`
- `frontend/src/styles.css`

### Phase 5. UX QA

Before considering a design pass complete, test:
- dark mode readability
- light mode readability
- card independence without visual chaos
- mobile / smaller laptop wrapping
- scan speed
- click target size
- scroll burden
- whether the first five seconds of the page communicate the right thing

## Best Use of Figma for AllIn Right Now

### Highest-value targets

1. Adjuster Dashboard
- Make each tool more recognizable
- Improve chart quality
- Clarify action-first flow

2. Manager Dashboard
- Evolve into a real team command center
- Make adjuster sorting and selection feel better
- Separate team overview from rules and data controls

3. Claims Workspace
- Make workflow execution unmistakably primary
- Keep customization subordinate
- Improve file note generation presentation

4. Access / Login
- Build the future SaaS front door
- Keep it enterprise and minimal

## Best Use of GitHub for AllIn Right Now

### Use GitHub to formalize:

1. Design tokens
- colors
- spacing
- radius
- shadows
- typography

2. Component naming
- keep names consistent between Figma and React

3. Design decisions
- why a dashboard module exists
- why a visual system changed
- what not to do again

4. Incremental rollout
- branch per major UI pass
- notes on what changed and why

## Figma File Structure

The Figma workspace should be organized into these pages:

1. Foundations
- colors
- typography
- spacing
- grid
- elevation
- icon style

2. Components
- all reusable UI pieces
- variants and states

3. Adjuster Dashboard
- dashboard compositions
- tool states
- chart directions

4. Manager Dashboard
- overview
- adjuster sort
- team dashboard
- data
- rules
- coaching

5. Claims Workspace
- workflow
- customization
- claim info
- generated note

6. Intake
- guided form
- review / print states

7. Access
- login
- grant access
- provisioning / post-payment states

8. Handoff
- approved screens only
- implementation notes

## Naming Rules for Easier Handoff

Figma component names should map cleanly to code.

Use names like:
- `Card/Tool/OperationalSnapshot`
- `Card/Tool/TeamReminders`
- `Card/Tool/NeedsReview`
- `Card/Tool/StarredClaims`
- `Chart/UserVsTeam`
- `Chart/PromoterTrend`
- `Claims/BrowserCard`
- `Claims/ChecklistRow`
- `Manager/AdjusterSelector`
- `Manager/TeamReminderComposer`
- `Access/LoginPanel`

Avoid vague names like:
- `Card 14`
- `New Frame`
- `Dashboard Final`
- `Clean Version 2`

## What Figma Should Output for Easy Integration

Figma output should favor:
- auto layout
- named styles
- variables
- SVG-friendly icons
- realistic component states
- simple gradients
- readable spacing

Avoid:
- rasterized charts
- flattened text
- impossible shadows
- decorative blobs that cannot be implemented cleanly
- one-off layout hacks

## Figma Prompt Format for AllIn

Use this format when prompting Figma AI:

```text
Design a premium enterprise SaaS insurance claims interface for AllIn.

User role:
[Adjuster or Manager]

Page:
[Dashboard / Claims / Manager Dashboard / Intake / Access]

Primary outcome:
[What the user should do fastest]

Visual direction:
- calm
- high-signal
- low-noise
- blue-led trust palette
- restrained accent colors
- accessible in dark and light mode
- polished but not flashy

UX priorities:
- reduce cognitive load
- improve scan speed
- reduce wasted scrolling
- highlight unfinished work
- keep important actions easy to click
- make each tool visually distinct without hurting readability

Apply these UX laws:
- Hick's Law
- Fitts's Law
- Jakob's Law
- Law of Proximity
- Law of Common Region
- Aesthetic-Usability Effect
- Pareto Principle
- Serial Position Effect
- Tesler's Law
- Von Restorff Effect

Output requirements:
- use auto layout
- use reusable components
- create clear states and variants
- use implementation-friendly styling
- avoid non-buildable effects
```

## GitHub Handoff Checklist

Before implementation begins, the design should answer:
- What is the primary purpose of the page?
- What is the highest-priority module?
- What components are new vs reused?
- What tokens changed?
- What states must be supported?
- What should happen in dark mode?
- What should happen in light mode?
- What should collapse?
- What should be manager-only?
- What should be adjuster-only?

## Product Rules We Should Keep

### Dashboard
- operational work first
- guidance second
- analytics after that

### Manager Dashboard
- team oversight first
- adjuster sorting central
- rules and data available but not dominant

### Claims
- workflow first
- customization second
- claim info as support

### Access
- extremely minimal
- role-aware
- future-ready for SSO / Okta-like identity

## How This Supports SaaS Rollout

This workflow helps the product become more SaaS-ready because it creates:
- repeatable design standards
- role-based UI logic
- cleaner implementation handoff
- easier future white-label or tenant configuration
- clearer access and onboarding flows

As AllIn grows, this design workflow should support:
- sales demo materials
- implementation onboarding kits
- future client-specific dashboard configuration
- training content
- marketing pages using the same core brand system

## Immediate Next Actions

1. Build a shared Figma file using the page structure above.
2. Start with Dashboard and Manager Dashboard as the first serious design surfaces.
3. Mirror the approved component names into React component names where practical.
4. Keep brand tokens in code as the implementation source of truth.
5. Document all future major visual passes in GitHub alongside code changes.
