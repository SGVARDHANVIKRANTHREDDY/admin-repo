import "server-only";
import { createAdminClient } from "@buildx/db/admin";
import { createClient } from "@buildx/db/server";
import { DEV_USER, isDevAuthBypass } from "@buildx/db/dev-bypass";
import type { Json } from "@buildx/db/types";
import {
  DEFAULT_ROLE_PERMISSIONS,
  type Permission,
  PERMISSIONS,
  ROLES,
  type Role,
} from "@buildx/validators";
import { isVerifiedStudentEmail } from "./email-policy";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { type Access, can, isStaff, type RoleAssignment, type Scope } from "./access";

/** Verified user (calls Supabase Auth — never trusts the cookie alone). Deduped per request. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email_confirmed_at) return null;
  return data.user;
});

/** Roles + permissions for the current user, or null when signed out. Deduped per request. */
export type AccessFailureReason =
  | "dev_bypass"
  | "signed_out"
  | "email_unconfirmed"
  | "role_lookup_failed"
  | "no_role"
  | "student_email_unverified";

export type AccessResult =
  | { access: Access; reason: null }
  | { access: null; reason: Exclude<AccessFailureReason, "dev_bypass"> };

function normalizeRole(value: unknown): Role | null {
  if (typeof value !== "string") return null;
  if (value === "buildx_admin") return "admin";
  return (ROLES as readonly string[]).includes(value) ? (value as Role) : null;
}

function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (PERMISSIONS as readonly string[]).includes(value);
}

export const getAccessResult = cache(async (): Promise<AccessResult> => {
  if (isDevAuthBypass()) return { access: devAccess(), reason: null };
  const user = await getUser();
  if (!user) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return { access: null, reason: "signed_out" };
    return { access: null, reason: "email_unconfirmed" };
  }
  const supabase = await createClient();
  const { data: roleRows, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  if (roleError) return { access: null, reason: "role_lookup_failed" };
  const roles: RoleAssignment[] = (roleRows ?? []).flatMap((row): RoleAssignment[] => {
    const role = normalizeRole(row.role);
    return role
      ? [
          {
            role,
            department_id: null,
            institution_id: null,
            permissions: DEFAULT_ROLE_PERMISSIONS[role],
          },
        ]
      : [];
  });
  const permissions = [...new Set(roles.flatMap((role) => role.permissions))];
  if (
    roles.some((assignment) => assignment.role === "student") &&
    !isVerifiedStudentEmail(user.email, user.email_confirmed_at)
  ) {
    return { access: null, reason: "student_email_unverified" };
  }
  if (!roles.length) return { access: null, reason: "no_role" };
  return {
    access: {
      userId: user.id,
      email: user.email ?? "",
      roles,
      permissions,
    },
    reason: null,
  };
});

export const getAccess = cache(async (): Promise<Access | null> => {
  const result = await getAccessResult();
  return result.access;
});

/** DEV_AUTH_BYPASS: a local super admin holding every permission (never in production). */
function devAccess(): Access {
  const permissions = [...PERMISSIONS];
  return {
    userId: DEV_USER.id,
    email: DEV_USER.email,
    roles: [{ role: "super_admin", department_id: null, institution_id: null, permissions }],
    permissions,
  };
}

/** Page guard: redirects to login when signed out. */
export async function requireAccess(opts: { loginPath?: string; next?: string } = {}) {
  const access = await getAccess();
  if (!access) {
    const login = opts.loginPath ?? "/login";
    redirect(opts.next ? `${login}?next=${encodeURIComponent(opts.next)}` : login);
  }
  return access;
}

/** Page guard: requires a staff role (admin console layout). */
export async function requireStaff() {
  const access = await requireAccess();
  if (!isStaff(access)) redirect("/forbidden");
  return access;
}

/** Page guard: requires a permission (optionally scoped). Redirects to /forbidden otherwise. */
export async function requirePermission(permission: Permission, scope?: Scope) {
  const access = await requireAccess();
  if (!can(access, permission, scope)) redirect("/forbidden");
  return access;
}

export async function requestMeta() {
  const h = await headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null,
    userAgent: h.get("user-agent"),
  };
}

/**
 * Append-only audit trail. Every mutating server action calls this after it succeeds.
 * Uses the service-role client because audit_logs has no insert policy for users.
 */
export async function audit(entry: {
  access: Pick<Access, "userId" | "email">;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: Json;
  after?: Json;
  impersonatorId?: string | null;
}): Promise<boolean> {
  try {
    const meta = await requestMeta();
    const { error } = await createAdminClient()
      .from("buildx_audit_logs")
      .insert({
        actor_id: entry.access.userId,
        action: entry.action,
        entity_table: entry.entityType,
        entity_id: entry.entityId ?? null,
        metadata: {
          ...(entry.before === undefined ? {} : { before: entry.before }),
          ...(entry.after === undefined ? {} : { after: entry.after }),
          actor_email: entry.access.email,
          impersonator_id: entry.impersonatorId ?? null,
          ip: meta.ip,
          user_agent: meta.userAgent,
        },
      });
    if (error) {
      console.error("[audit] failed to write audit log", error);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[audit] failed to write audit log", error);
    return false;
  }
}

export { can, isStaff, hasRole } from "./access";
export type { Access, Scope } from "./access";
