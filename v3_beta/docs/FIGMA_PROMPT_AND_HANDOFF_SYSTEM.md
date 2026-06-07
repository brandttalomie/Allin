# AllIn Figma Prompt And Handoff System

## Purpose

This document defines the exact workflow for using Figma as a design-generation and refinement tool, then turning that design work into implementation-ready frontend tasks for AllIn.

The point is not to ask Figma for random "better dashboards."

The point is to get:
- better design exploration
- cleaner outputs
- easier developer implementation
- fewer mismatches between design and code

## Core Workflow

Use this 4-part loop every time:

1. Brief the screen clearly
2. Prompt Figma in a structured way
3. Normalize the Figma output into a handoff format
4. Implement in React/CSS using the handoff format

## Part 1. Design Brief Template

Before prompting Figma, fill this out:

- Page:
- Role:
- Main task:
- Most important content:
- Current UX problem:
- What should become faster:
- What should become less visible:
- Required modules:
- Required states:
- Light mode needs:
- Dark mode needs:
- UX laws to prioritize:

## Part 2. Figma Prompt Format

Use this exact structure when prompting Figma AI.

```text
Design a premium enterprise SaaS insurance claims interface for AllIn.

Page:
[Adjuster Dashboard / Manager Dashboard / Claims Workspace / Intake Form / Claims Browser / Login]

User role:
[Adjuster or Manager]

Main user task:
[Describe the fastest important task]

Primary modules that must exist:
- [module 1]
- [module 2]
- [module 3]

Constraints:
- Use auto layout
- Use reusable components
- Use accessible contrast
- Support both light and dark themes
- Keep the design implementation-friendly for React and CSS
- Avoid decorative effects that are hard to build
- Keep one primary purpose for the screen

Visual direction:
- calm
- high-signal
- low-noise
- premium SaaS
- blue-led trust palette
- restrained maroon accent
- workflow green/yellow/red only for real claim health states

UX direction:
- reduce cognitive load
- reduce clicks
- improve scan speed
- reduce wasted scrolling
- make the most important action obvious in under 5 seconds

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

Required output:
- one primary design direction
- one secondary alternative
- component list
- states/variants list
- notes for developer handoff
```

## Part 3. Required Figma Output

The output should not just be a screen.

It should include:

### A. Approved frame
- one chosen screen
- desktop-first
- clear module hierarchy

### B. Component list
- each repeated UI pattern named clearly

Example names:
- `Card/Tool/OperationalSnapshot`
- `Card/Tool/TeamReminders`
- `Card/Tool/NeedsReview`
- `Chart/UserVsTeam`
- `Claims/ChecklistRow`
- `Claims/QuickActionTile`
- `Manager/AdjusterSelector`

### C. States and variants
- default
- hover
- selected
- collapsed
- empty
- loading
- success
- warning
- destructive

### D. Foundation references
- spacing
- text hierarchy
- color use
- icon use
- border radius
- shadows

### E. Developer notes
- which modules are most important
- what is interactive
- what collapses
- what is role-specific
- what should stay keyboard accessible

## Part 4. Handoff Format For Codex

When bringing a Figma concept back into this codebase, the handoff should be written in this format:

```text
Page:

Goal:

Primary UX change:

Modules changed:
- 
- 
-

New components needed:
- 
- 
-

Component states:
- 
- 
-

Visual rules:
- 
- 
-

Behavior rules:
- 
- 
-

Files likely affected:
- frontend/src/components/
- frontend/src/modules/
- frontend/src/styles.css
- frontend/src/brand-tokens.css

Keep:
- 
- 
-

Remove or reduce:
- 
- 
-
```

## Best Figma-to-Code Translation Rule

Do not ask me to "match the Figma exactly" if the Figma design depends on:
- image-based charts
- unbuildable glow stacks
- decorative overlay noise
- non-semantic layout tricks

Instead, bring back:
- layout structure
- hierarchy
- component behavior
- token ideas
- chart style direction
- card identity

Those translate well into code.

## Best Targets For This Workflow

### 1. Adjuster Dashboard
Use Figma for:
- stronger card individuality
- clearer action-first hierarchy
- improved chart surfaces
- reminder and priority claim presentation

### 2. Manager Dashboard
Use Figma for:
- team overview structure
- adjuster sort controls
- rules vs oversight separation
- coaching and notes surfaces

### 3. Claims Workspace
Use Figma for:
- checklist-first layout
- quick actions
- generated file note presentation
- customization vs workflow separation

### 4. Intake
Use Figma for:
- progressive disclosure
- smart defaults
- review layout
- mobile-safe form behavior

## What Codex Can Implement Best From Figma

I can implement Figma output fastest when it includes:
- clear component names
- clear states
- layout rules
- spacing rules
- interaction notes
- no ambiguity about what is primary vs secondary

I can implement it less reliably when the Figma output is:
- visually impressive but structurally vague
- missing states
- not grouped into reusable components
- dependent on image-heavy tricks

## Recommended Working Cadence

For each major screen:

1. Use one prompt
2. Generate 2 directions in Figma
3. Pick one
4. Normalize into the handoff format
5. Implement in code
6. Review live preview
7. Refine only what still matters

This prevents redesign churn.

## Immediate AllIn Use Case

The best immediate use of this workflow is:

1. Adjuster Dashboard prompt set
2. Manager Dashboard prompt set
3. Claims Workspace prompt set

Those three areas drive the most value.
