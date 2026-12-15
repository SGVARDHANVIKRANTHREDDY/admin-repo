import type { Role } from "./enums";

/**
 * Permission catalogue (`resource:action`). Seeded into `permissions` by supabase/seed.sql
 * and checked by `can()` in @buildx/auth and `authz.has_permission()` in SQL.
 */
export const PERMISSIONS = [
  "dashboard:read",
  "students:read",
  "students:write",
  "students:impersonate",
  "departments:read",
  "departments:write",
  "institutions:write",
  "mentors:write",
  "teams:read",
  "teams:write",
  "projects:read",
  "projects:review",
  "projects:approve",
  "projects:publish",
  "showcase:write",
  "taxonomy:write",
  "events:read",
  "events:write",
  "content:write",
  "certificates:read",
  "certificates:issue",
  "certificates:revoke",
  "badges:write",
  "email:read",
  "email:send",
  "email:broadcast",
  "email:templates",
  "email:settings",
  "crm:read",
  "crm:write",
  "tickets:read",
  "tickets:write",
  "media:write",
  "reports:read",
  "roles:write",
  "audit:read",
  "integrations:write",
  "api_keys:write",
  "feature_flags:write",
  "settings:write",
  "system:read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL = [...PERMISSIONS];
const READ_ONLY_STAFF: Permission[] = [
  "dashboard:read",
  "students:read",
  "departments:read",
  "teams:read",
  "projects:read",
  "events:read",
  "certificates:read",
  "reports:read",
];

/** Default role → permission matrix (editable at runtime in Admin → Roles & Permissions). */
export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  super_admin: ALL,
  admin: ALL.filter((p) => !["students:impersonate", "roles:write", "api_keys:write"].includes(p)),
  principal: [...READ_ONLY_STAFF, "projects:approve", "audit:read"],
  hod: [...READ_ONLY_STAFF, "projects:review", "projects:approve", "mentors:write"],
  faculty_mentor: [
    "dashboard:read",
    "students:read",
    "teams:read",
    "projects:read",
    "projects:review",
  ],
  reviewer: ["dashboard:read", "projects:read", "projects:review"],
  club_lead: [
    ...READ_ONLY_STAFF,
    "events:write",
    "content:write",
    "certificates:issue",
    "email:read",
    "email:send",
    "crm:read",
    "crm:write",
    "tickets:read",
    "tickets:write",
  ],
  student: [],
  // Partners only see published content (already public) plus events.
  partner: ["events:read"],
};

/** Roles whose assignment is scoped to a department (RLS + `can()` enforce the scope). */
export const DEPARTMENT_SCOPED_ROLES: Role[] = ["hod", "faculty_mentor"];
