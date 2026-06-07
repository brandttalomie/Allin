# ALLin Security Foundation

This document records the current baseline security scaffolding added to the platform. It is a development foundation, not a legal certification or final compliance attestation.

## Implemented Baseline

- Hardened backend HTTP headers for API responses
- Request ID normalization and propagation
- Basic in-memory rate limiting
- Restrictive CORS allowlist via environment configuration
- Request identity normalization through trusted headers
- Role-aware request context with manager/admin enforcement on privileged routes
- Express `x-powered-by` disabled
- Request body size limits configurable through environment variables
- Audit log ID generation moved to cryptographically strong UUIDs
- Audit metadata truncation/redaction for safer logging

## Environment Variables

- `PORT`
- `NODE_ENV`
- `ALLOWED_ORIGINS`
- `MAX_BODY_SIZE`
- `RATE_LIMIT_WINDOW_MS`
- `RATE_LIMIT_MAX`
- `ALLOW_INSECURE_DEV_DEFAULTS`
- `TRUST_PROXY`

## Important Current Limitation

This project still needs additional work before it should be considered ready for production-grade legal/compliance review.

Examples of follow-up work:

- real authentication and session management
- signed tokens or server-backed session cookies
- encryption at rest for persisted PHI/PII-sensitive data
- secrets management
- persistent audit storage
- tamper-evident audit trails
- field-level authorization
- structured DTO validation across all write endpoints
- upload malware scanning and content validation
- data retention and deletion policies
- incident response hooks and monitoring
- vendor/subprocessor review
- privacy/legal policy alignment

## Compliance Position

This codebase should be treated as having a stronger security baseline than before, but not yet as compliant by default with any specific regulatory regime.

Legal/compliance review should happen before release for any applicable requirements such as:

- state insurance regulations
- privacy notice / consent obligations
- record retention obligations
- internal audit and access review obligations
- any customer contractual security controls
