# Adjuster Activity Tracking Roadmap

## Purpose

This document prepares the future design for tracking when adjusters are actively in claims, similar in spirit to Converge-style presence and activity awareness.

This is not an implementation plan for immediate build-out.

It is a rollout-prep note so the product can evolve toward:
- better manager visibility
- smarter training data
- clearer workload awareness
- cleaner future collaboration tools

## Core Idea

The future system should know, at a high level:
- which adjuster is currently working
- which claim they are in
- what kind of activity they are performing
- how long they have been active
- when they went idle or left the file

This should help managers understand work patterns without turning the system into invasive surveillance.

## What To Track Later

### Session presence
- logged in
- active in app
- idle
- signed out

### Claim presence
- current claim open
- current module open
- last active claim
- time first entered claim
- last activity timestamp

### Workflow activity
- checklist item toggled
- step note updated
- pinned note added
- action plan changed
- generated note created
- claim milestone marked

### Summary activity
- active claims touched today
- total time on claims
- files reopened
- number of generated notes
- number of milestone updates

## What Not To Do

Do not design this as:
- keystroke logging
- invasive employee surveillance
- minute-by-minute punishment metrics
- a replacement for quality review

It should be an operational awareness layer, not a trust-breaking monitor.

## Best Product Uses

### Manager use
- see who is actively working files
- see which claims are getting attention
- identify claims sitting untouched
- understand coaching opportunities
- support team balancing

### Training use
- identify patterns of strong workflow habits
- compare stronger reps vs weaker reps
- build better sandbox scenarios
- create future onboarding examples

### Dashboard use later
- “claims touched today”
- “last active on this file”
- “idle open claim”
- “work in progress by adjuster”

## Recommended Future Data Model

### 1. Presence session
- `presence_session_id`
- `user_id`
- `organization_id`
- `started_at`
- `ended_at`
- `status`
- `identity_provider`

### 2. Claim activity event
- `activity_event_id`
- `user_id`
- `claim_id`
- `module`
- `activity_type`
- `created_at`
- `metadata`

### 3. Claim presence snapshot
- `user_id`
- `claim_id`
- `entered_at`
- `last_seen_at`
- `active_seconds`
- `is_current`

## Event Examples

Useful future event types:
- `claim.opened`
- `claim.closed_view`
- `checklist.item_checked`
- `checklist.item_unchecked`
- `step.note_updated`
- `pinned_note_added`
- `action_item_created`
- `file_note_generated`
- `milestone.contacted`
- `milestone.inspected`
- `milestone.paid`

## UX Principles For Future Rollout

If this is ever surfaced in the UI, follow these rules:
- keep it calm
- keep it useful
- avoid punitive language
- summarize patterns instead of flooding raw timestamps
- show team value first, not surveillance value

Examples of good wording:
- `Active now`
- `Recently worked`
- `No recent activity`
- `Needs attention`

Examples of bad wording:
- `Not working`
- `Inactive rep`
- `Underperforming now`

## Rollout Order

### Phase 1: silent backend logging
- claim-open and claim-close events
- key workflow event logging
- no visible UI yet

### Phase 2: manager-only summaries
- claims touched today
- last active by adjuster
- open claim activity summary

### Phase 3: team balancing tools
- oldest untouched files
- active workload by adjuster
- recent touch cadence

### Phase 4: training integration
- identify strong workflow habits
- create scenario-based coaching examples
- map active vs inactive handling patterns into sandbox

## Guardrails

- all activity data must remain inside company-controlled infrastructure
- role restrictions must apply
- audit logging should capture who accessed activity summaries
- managers should see summarized operational signals first
- raw event detail should be limited and purposeful

## Connection To Current Product Direction

This future layer fits well with the direction already underway:
- manager as team-overview workspace
- adjuster dashboard as daily working surface
- training and demo tools growing in parallel
- future login and SSO readiness

## Best Immediate Next Step

Do not build the tracking tool yet.

Instead, as other features are implemented, keep making sure important claim actions are easy to convert into structured activity events later.
