import type { MasterdataRole } from "@/lib/auth";

// Shared by the User Management page (client) and its server actions.

export const ALL_ROLES: MasterdataRole[] = ["system_admin", "admin", "user", "viewer", "usermanagement_admin"];

export const ROLE_LABELS: Record<MasterdataRole, string> = {
  system_admin: "System admin",
  admin: "Admin",
  user: "User",
  viewer: "Viewer",
  usermanagement_admin: "User management admin",
};

// Who can open Admin → User Management: create users, reset passwords and
// assign roles.
export const USER_MANAGERS: MasterdataRole[] = ["system_admin", "usermanagement_admin"];

// Only a system_admin grants or removes these, and only a system_admin
// changes the roles or password of an account holding one (a
// usermanagement_admin may still reset their own password). Otherwise a
// usermanagement_admin could make themselves system_admin, or take over an
// admin's account by setting its password.
export const PRIVILEGED_ROLES: MasterdataRole[] = ["system_admin", "usermanagement_admin"];

export const MIN_PASSWORD_LENGTH = 8;

export function canManageUsers(roles: MasterdataRole[]) {
  return roles.some((r) => USER_MANAGERS.includes(r));
}

// Whether `callerRoles` may change roles or set the password of an account
// holding `targetRoles`. `self` lets a usermanagement_admin reset their own
// password (but not change their own roles: see canToggleRole).
export function canManageAccount(callerRoles: MasterdataRole[], targetRoles: MasterdataRole[], self = false) {
  if (callerRoles.includes("system_admin")) return true;
  if (!canManageUsers(callerRoles)) return false;
  return self || !targetRoles.some((r) => PRIVILEGED_ROLES.includes(r));
}

export function canToggleRole(callerRoles: MasterdataRole[], targetRoles: MasterdataRole[], role: MasterdataRole) {
  if (callerRoles.includes("system_admin")) return true;
  return canManageAccount(callerRoles, targetRoles) && !PRIVILEGED_ROLES.includes(role);
}
