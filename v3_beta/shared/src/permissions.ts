export const ROLE_KEYS = ["handler", "manager", "admin", "read_only"] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export const PERMISSION_KEYS = [
  "claim.read",
  "claim.write",
  "claim.close",
  "claim.reopen",
  "claim.delete",
  "workflow.step.update",
  "workflow.milestone.update",
  "workflow.progress.override",
  "notes.generate",
  "notes.edit",
  "templates.claim.edit",
  "templates.global.edit",
  "manager.thresholds.edit",
  "manager.hints.edit",
  "manager.featured.edit",
  "manager.exceptions.read",
  "manager.imports.run",
  "admin.users.manage",
  "admin.roles.manage",
  "admin.org.manage",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export const ROLE_PERMISSIONS: Record<RoleKey, PermissionKey[]> = {
  handler: [
    "claim.read",
    "claim.write",
    "workflow.step.update",
    "workflow.milestone.update",
    "notes.generate",
    "notes.edit",
    "templates.claim.edit",
  ],
  manager: [
    "claim.read",
    "claim.write",
    "claim.close",
    "claim.reopen",
    "workflow.step.update",
    "workflow.milestone.update",
    "notes.generate",
    "notes.edit",
    "templates.claim.edit",
    "templates.global.edit",
    "manager.thresholds.edit",
    "manager.hints.edit",
    "manager.featured.edit",
    "manager.exceptions.read",
    "manager.imports.run",
  ],
  admin: [...PERMISSION_KEYS],
  read_only: ["claim.read", "manager.exceptions.read"],
};
