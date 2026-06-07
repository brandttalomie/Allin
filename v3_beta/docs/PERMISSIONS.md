# V3 Roles And Permissions

## Roles

### Handler
- Read assigned claims
- Update claim checklist
- Update notes and action items
- Mark milestones
- Close claims if permission is granted by org policy

### Manager
- All handler permissions
- Edit thresholds
- Edit manager hints
- Manage featured claims
- Run driver imports
- Review exceptions

### Admin
- All manager permissions
- Manage users
- Manage roles
- Manage organization settings
- Manage feature flags

### Read Only
- Read dashboards
- Read claim records
- Read audit history

## Permission Keys

### Claims
- `claim.read`
- `claim.write`
- `claim.close`
- `claim.reopen`
- `claim.delete`

### Workflow
- `workflow.step.update`
- `workflow.milestone.update`
- `workflow.progress.override`

### Notes
- `notes.generate`
- `notes.edit`
- `templates.claim.edit`
- `templates.global.edit`

### Manager
- `manager.thresholds.edit`
- `manager.hints.edit`
- `manager.featured.edit`
- `manager.exceptions.read`
- `manager.imports.run`

### Admin
- `admin.users.manage`
- `admin.roles.manage`
- `admin.org.manage`

## Initial Role Mapping

### Handler
- `claim.read`
- `claim.write`
- `workflow.step.update`
- `workflow.milestone.update`
- `notes.generate`
- `notes.edit`
- `templates.claim.edit`

### Manager
- all Handler permissions
- `claim.close`
- `claim.reopen`
- `templates.global.edit`
- `manager.thresholds.edit`
- `manager.hints.edit`
- `manager.featured.edit`
- `manager.exceptions.read`
- `manager.imports.run`

### Admin
- all Manager permissions
- `claim.delete`
- `admin.users.manage`
- `admin.roles.manage`
- `admin.org.manage`

### Read Only
- `claim.read`
- `manager.exceptions.read`

## Enforcement Rules
- UI hides unauthorized controls.
- API rejects unauthorized actions even if the UI is bypassed.
- Audit logging applies to threshold, hint, closure, reopen, and featured-claim changes.
