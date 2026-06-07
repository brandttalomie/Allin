# V3 API Plan

## Auth
- `POST /auth/login`
- `POST /auth/logout`
- `GET /auth/session`

## Claims
- `GET /claims`
- `GET /claims/deleted`
- `POST /claims`
- `GET /claims/:claimId`
- `PATCH /claims/:claimId`
- `POST /claims/:claimId/close`
- `POST /claims/:claimId/reopen`
- `POST /claims/:claimId/delete`
- `POST /claims/:claimId/restore`
- `DELETE /claims/:claimId`
- `DELETE /claims/deleted`

## Workflow
- `PATCH /claims/:claimId/steps/:stepKey`
- `PATCH /claims/:claimId/steps/:stepKey/items/:itemKey`
- `PATCH /claims/:claimId/milestones`
- `GET /claims/:claimId/progress`

## Notes
- `POST /notes/icr/generate`
- `POST /notes/file/generate`
- `GET /templates/note`
- `PUT /templates/note/global`
- `PUT /templates/note/claim/:claimId`

## Customization
- `GET /customization/canned-phrases`
- `PUT /customization/canned-phrases/:lossType/:itemKey`

## Manager
- `GET /manager/thresholds`
- `PUT /manager/thresholds`
- `GET /manager/hints`
- `PUT /manager/hints/:lossType/:stepKey`
- `GET /manager/featured-claims`
- `PUT /manager/featured-claims/:claimId`
- `GET /manager/exceptions`

## Imports
- `POST /imports/positive-drivers`
- `POST /imports/negative-drivers`
- `GET /imports`

## Audit
- `GET /audit`
- `GET /audit/:entityType/:entityId`
