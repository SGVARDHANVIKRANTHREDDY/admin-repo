import type { Permission, Role } from "@buildx/validators";

/** Effective access for the signed-in user (loaded via the `get_my_access` RPC). */
export type RoleAssignment = {
  role: Role;
  department_id: string | null;
  institution_id: string | null;
  /** Permissions granted by THIS assignment (so scopes can be checked per role). */
  permissions: Permission[];
};

export type Access = {
  userId: string;
  email: string;
  roles: RoleAssignment[];
  permissions: Permission[];
};

export type Scope = { departmentId?: string | null };

const STAFF: Role[] = [
  "super_admin",
  "admin",
  "principal",
  "hod",
  "faculty_mentor",
  "reviewer",
  "club_lead",
];

export function hasRole(access: Access | null | undefined, ...roles: Role[]) {
  return !!access?.roles.some((r) => roles.includes(r.role));
}

export function isStaff(access: Access | null | undefined) {
  return !!access?.roles.some((r) => STAFF.includes(r.role));
}

export function isStaffRole(role: Role) {
  return STAFF.includes(role);
}

/**
 * Pure permission check used on server and client. Mirrors SQL `authz.has_permission`:
 * a department-scoped role only grants the permission inside its department.
 * NOTE: UI checks are for UX only — RLS + requirePermission() are the real enforcement.
 */
export function can(access: Access | null | undefined, permission: Permission, scope: Scope = {}) {
  if (!access) return false;
  return access.roles.some(
    (r) =>
      r.permissions.includes(permission) &&
      (!scope.departmentId || r.department_id === null || r.department_id === scope.departmentId),
  );
}
