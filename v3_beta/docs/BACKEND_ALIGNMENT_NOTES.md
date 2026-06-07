# Backend Alignment Notes

## Purpose

This note records the recent backend alignment work meant to bring the service layer closer to the current frontend direction and future enterprise goals.

## What Was Strengthened

### Auth foundation
- mock login now resolves against the seeded user directory instead of older hardcoded ids
- workspace profiles can now be listed from the backend
- a workspace bootstrap payload now exists for future frontend initialization

### Team and identity
- backend now exposes team-directory data for manager use
- platform identity settings are now available through manager endpoints
- seed data includes multiple adjusters, a manager, and an admin

### Claim ownership
- claims now support assigned adjuster identity
- seeded claims now carry assigned owner data
- handler-scoped dashboard and claims queries are ready to respect ownership
- manager views can still see the broader team picture

## Why It Matters

This moves the backend closer to:
- real login support
- future Okta / SSO integration
- true manager-by-adjuster oversight
- handler-specific dashboards and claim lists
- cleaner SaaS-ready platform boundaries

## What Still Needs To Happen

1. Replace frontend mock session switching with real auth/session API usage
2. Move more manager and dashboard screens to backend-fed data
3. Add persistent storage under platform state
4. Harden RBAC checks by role and permission
5. Move claim assignment from seed/demo behavior to real editable ownership
