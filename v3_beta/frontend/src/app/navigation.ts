import type { WorkspaceRole } from "../services/session";

export interface AppNavItem {
  id: string;
  label: string;
  path: string;
  roles: WorkspaceRole[];
  enabled: boolean;
}

export const appNavigation: AppNavItem[] = [
  { id: "dashboard", label: "Dashboard", path: "/dashboard", roles: ["adjuster", "manager"], enabled: true },
  { id: "intake", label: "Intake", path: "/intake", roles: ["adjuster", "manager"], enabled: true },
  { id: "claims", label: "Claims", path: "/claims", roles: ["adjuster", "manager"], enabled: true },
  { id: "claims-browser", label: "Claims Browser", path: "/claims-browser", roles: ["adjuster", "manager"], enabled: false },
  { id: "photos", label: "Photos", path: "/photos", roles: ["adjuster", "manager"], enabled: false },
  { id: "manager", label: "Manager Dashboard", path: "/manager", roles: ["manager"], enabled: true },
  { id: "policy", label: "Policy", path: "/policy", roles: ["adjuster", "manager"], enabled: false },
  { id: "documents", label: "Documents", path: "/documents", roles: ["adjuster", "manager"], enabled: false },
  { id: "payments", label: "Payments", path: "/payments", roles: ["adjuster", "manager"], enabled: false },
  { id: "qa-audit", label: "QA Audit", path: "/qa-audit", roles: ["manager"], enabled: false },
];

export function getNavigationForRole(role: WorkspaceRole) {
  return appNavigation.filter((item) => item.enabled && item.roles.includes(role));
}
