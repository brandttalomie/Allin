# AllIn Figma Prompt Pack

## How To Use

Copy one prompt below into Figma AI.

Then bring back:
- screenshot
- exported frame
- component list
- or the filled handoff format from `FIGMA_PROMPT_AND_HANDOFF_SYSTEM.md`

## 1. Adjuster Dashboard Prompt

```text
Design the AllIn Adjuster Dashboard for a property claims adjuster.

Goal:
Create a calm, high-signal dashboard that helps an adjuster start the day, see claim priorities, resume work quickly, and act on the most important claims without feeling overwhelmed.

Primary modules:
- Overall Claims Health
- Operational Snapshot
- Team Reminders
- Starred Claims
- Needs Review
- User vs Team
- Promoter Trend
- Language Signals

UX goals:
- Key priorities visible in under 5 seconds
- Strong separation between urgent claims and lower-priority analytics
- Dashboard tools should feel visually distinct from one another
- Readability must remain excellent in both dark and light mode
- Charts should feel premium and implementation-friendly

Design rules:
- Use auto layout
- Use reusable components
- Use a blue-led trust palette
- Use restrained maroon accents
- Use green/yellow/red only for actual claim-health states
- Avoid noisy gradients and generic startup visual styles

Apply:
- Hick's Law
- Fitts's Law
- Jakob's Law
- Proximity
- Common Region
- Aesthetic-Usability Effect
- Pareto Principle
- Serial Position Effect

Output:
- one primary direction
- one secondary direction
- component names
- states and variants
- developer handoff notes
```

## 2. Manager Dashboard Prompt

```text
Design the AllIn Manager Dashboard for an insurance claims manager overseeing a team of adjusters.

Goal:
Create a manager command center that makes it easy to sort between adjusters, see team health quickly, coach adjusters, manage reminders, and tune operational rules without creating visual overload.

Primary modules:
- Team Overview
- Adjuster selector
- Open claims / pending / action plans
- Quality and trend summaries
- Team reminders
- Manager notes to adjusters
- Rules and thresholds
- Review data upload area

UX goals:
- Make team oversight the primary purpose
- Make adjuster sorting central and obvious
- Keep rules/data editing secondary to operational overview
- Reduce scrolling and tool duplication
- Preserve a calm enterprise feel

Design rules:
- Use auto layout
- Use reusable components
- Separate oversight surfaces from editing surfaces
- Keep charts clear and scannable
- Avoid admin-form clutter

Apply:
- Hick's Law
- Fitts's Law
- Jakob's Law
- Proximity
- Common Region
- Tesler's Law
- Aesthetic-Usability Effect
- Serial Position Effect

Output:
- one primary direction
- one secondary direction
- component names
- states and variants
- developer handoff notes
```

## 3. Claims Workspace Prompt

```text
Design the AllIn Claims Workspace for an adjuster actively handling a claim.

Goal:
Make the checklist and step progression the unmistakable center of the experience. Support notes, milestones, generated file note review, and claim-specific canned customization without letting customization overpower the live workflow.

Primary modules:
- Claim summary
- Checklist steps
- Step notes
- Quick actions
- Milestone actions
- Pinned notes
- Action plan
- Generated file note
- Claim phrases tab
- Claim info tab

UX goals:
- Checklist execution should dominate the center of gravity
- Quick actions should reduce friction
- Notes and file note generation should be easy to understand
- Customization should be clearly secondary to workflow
- Dense information should remain readable

Design rules:
- Use auto layout
- Use reusable components
- Use consistent checklist row patterns
- Avoid modal-heavy behavior
- Keep status and progress obvious at a glance

Apply:
- Hick's Law
- Fitts's Law
- Jakob's Law
- Proximity
- Similarity
- Tesler's Law
- Zeigarnik Effect
- Aesthetic-Usability Effect

Output:
- one primary direction
- one secondary direction
- component names
- states and variants
- developer handoff notes
```
