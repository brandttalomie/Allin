# Enterprise Expansion Plan

## Scope
This phase expands V3 toward an enterprise-grade claims workflow and analytics platform with:
- monthly manager uploads for quality and NPS analysis
- rule-based claim risk flagging
- manager-only collaboration and action planning
- sandbox testing data
- SaaS-ready security and multi-tenant design

## Implemented In Beta Preview
- Spreadsheet upload parsing in the manager module using `xlsx`
- Theme extraction from manager and customer comments using keyword-frequency NLP
- Dynamic manager and customer word-cloud views
- Structured top-issues / strengths / detractor / promoter summaries
- Rule-based claim flagging using policy inception date and date of loss
- Stored-claim handling, starring, manager hints, and collaboration previews

## Required Backend Services
- `uploads-service`
  - ingest `.xlsx`, `.xls`, `.csv`
  - validate expected columns
  - store upload batches per tenant and month
- `analytics-service`
  - compute quality/NPS themes
  - generate word-frequency outputs
  - build monthly summaries and trend series
- `risk-engine-service`
  - evaluate configurable flagging rules
  - support future criteria expansion
- `manager-collaboration-service`
  - comments
  - action plans
  - tasks
  - audit trail

## Security Model
- All PII and claim financial data must remain on client-controlled infrastructure
- Encrypt data at rest and in transit
- Enforce RBAC at the API layer
- Log all data access and write actions
- Keep analytics outputs tenant-scoped and role-scoped

## SaaS / Deployment Direction
- Multi-tenant schema with strict tenant isolation
- Support on-prem or private cloud deployment
- External integrations only through a secure API gateway
- Keep analytics workers deployable inside client-controlled environments

## Sandbox Requirements
- Generate only fake names, fake addresses, and fake claim facts
- Include scenarios for flagged and non-flagged claims
- Use sandbox mode to validate upload analytics, risk rules, and manager dashboards

## Testing Roadmap
1. Static analysis with SonarQube
2. UX observation in safe environments using Hotjar-equivalent tooling
3. Performance and load validation using JMeter or similar
4. Tenant-isolation and permission regression tests
5. Audit-log verification tests
