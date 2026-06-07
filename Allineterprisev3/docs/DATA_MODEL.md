# V3 Data Model

## Core Tables

### organizations
- id
- name
- status
- createdAt

### users
- id
- organizationId
- email
- firstName
- lastName
- status
- createdAt

### roles
- id
- key
- name

### user_role_assignments
- id
- userId
- roleId
- organizationId

### claims
- id
- organizationId
- claimNumber
- policyNumber
- insuredName
- lossType
- policyType
- status
- closureCode
- lossDate
- notificationDate
- assignmentDate
- contactDate
- inspectionDate
- paymentDate
- phone
- email
- address
- description
- concerns
- nextAction
- starred
- featured
- createdBy
- createdAt
- updatedAt

### claim_steps
- id
- claimId
- key
- label
- notes
- sortOrder

### claim_step_items
- id
- claimStepId
- key
- label
- checked
- checkedAt

### claim_action_items
- id
- claimId
- text
- dueDate
- completed
- completedAt
- createdAt

### claim_notes
- id
- claimId
- type
- body
- createdBy
- createdAt

### claim_history
- id
- claimId
- eventType
- message
- actorUserId
- createdAt

### note_templates
- id
- organizationId
- scope
- claimId
- intro
- transition
- closing
- createdBy
- updatedAt

### canned_phrases
- id
- organizationId
- lossType
- checklistItemKey
- prefix
- canned
- suffix
- updatedBy
- updatedAt

### manager_thresholds
- id
- organizationId
- metricKey
- green
- yellow
- target
- updatedBy
- updatedAt

### manager_hints
- id
- organizationId
- lossType
- stepKey
- body
- updatedBy
- updatedAt

### featured_claims
- id
- organizationId
- claimId
- tag
- reason
- updatedBy
- updatedAt

### imports
- id
- organizationId
- type
- sourceFileName
- rawText
- parsedSummary
- createdBy
- createdAt

### audit_logs
- id
- organizationId
- actorUserId
- entityType
- entityId
- action
- beforeJson
- afterJson
- createdAt
