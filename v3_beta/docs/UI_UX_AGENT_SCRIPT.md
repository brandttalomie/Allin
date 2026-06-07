# AllIn V3 UI/UX Improvement Script

## Highest-Impact UX Findings

1. Dashboard hierarchy is better than before, but it still mixes primary work signals with secondary analytics too tightly.
The dashboard should read in this order:
- What needs action now
- What should I resume
- What guidance applies today
- Performance context

2. Claims is still the biggest UX opportunity.
The workflow is the core value of the product, but `Claim Workflow` and `Customize` still compete inside a dense workspace. The checklist should dominate the center of the experience and setup/configuration should feel secondary.

3. Manager should feel like a control room first, not a feature container.
`Overview` should be the true decision surface. The rest should behave like drill-down workspaces, not equal-weight tool buckets.

4. Header and nav are visually strong, but still heavier than they need to be.
They should support the work surface, not compete with it.

5. Intake is useful, but still reads slightly more like a toolbox than a calm guided process.

6. The visual system still has too many variants of “important cards.”
Priority cards, wizard cards, dashboard cards, and manager cards should feel more unified.

## UX Law Priorities

Use these laws as the main decision filters:
- Aesthetic-Usability Effect
- Doherty Threshold
- Fitts’s Law
- Hick’s Law
- Jakob’s Law
- Law of Common Region
- Law of Praegnanz
- Law of Proximity
- Law of Similarity
- Law of Uniform Connectedness
- Miller’s Law
- Occam’s Razor
- Pareto Principle
- Postel’s Law
- Serial Position Effect
- Tesler’s Law
- Von Restorff Effect
- Zeigarnik Effect

## Current Page Priorities

### Dashboard
- Prioritize immediate action, restarted work, and manager guidance above analytics.
- Keep Team Reminders, Starred Claims, and Needs Review as the most visually prominent tools.
- Push lower-signal analytics down or behind collapse states.
- Reduce competing chart styles and card emphasis.

### Claims
- Make checklist execution the unmistakable center of gravity.
- Treat customization as secondary and subordinate.
- Keep next unresolved work highly visible.
- Simplify milestone actions into one consistent row.

### Manager
- Make Overview the command center.
- Keep editable controls and threshold logic deeper in the flow.
- Reduce how many different editor patterns appear at once.
- Make adjuster/team selection feel central to manager analysis.

### Intake
- Keep it linear and guided.
- Treat print and ICR tools as outputs of the flow, not co-equal controls.

### Header / Nav
- Keep brand strong but operational chrome lighter.
- Treat environment and role controls as secondary to core navigation.

## Reusable AI Script

```text
Audit and improve the AllIn V3 frontend UI/UX using the actual React codebase. Prioritize Dashboard, Claims, Manager, Intake, and Header/Nav. Optimize for a calm enterprise workflow tool that reduces cognitive load and makes unfinished work, team guidance, and priority claims obvious.

Apply these UX laws directly in the redesign:
- Aesthetic-Usability Effect
- Doherty Threshold
- Fitts’s Law
- Hick’s Law
- Jakob’s Law
- Law of Common Region
- Law of Prägnanz
- Law of Proximity
- Law of Similarity
- Law of Uniform Connectedness
- Miller’s Law
- Occam’s Razor
- Pareto Principle
- Postel’s Law
- Serial Position Effect
- Tesler’s Law
- Von Restorff Effect
- Zeigarnik Effect

Rules:
- Remove or defer low-signal UI before adding new UI.
- Each page must have one unmistakable primary purpose.
- Dashboard should prioritize: immediate action, restarted work, manager guidance, then performance context.
- Claims should prioritize checklist execution over setup/configuration.
- Manager should behave like a command center first and a settings area second.
- Intake should feel linear and guided, not like a toolbox.
- Reduce scrolling, duplicated visual patterns, and competing emphasis.
- Use existing code structure where possible and keep changes production-minded.

Return:
1. A prioritized change plan by page.
2. The exact components and styles to modify.
3. Implemented code changes.
4. A brief explanation of which UX laws each major change supports.
```

## Best Next Design Pass

If only one pass is done next, focus on:
1. Dashboard hierarchy
2. Claims workspace simplification

Those are the two highest-value UX gains still available in the product.
