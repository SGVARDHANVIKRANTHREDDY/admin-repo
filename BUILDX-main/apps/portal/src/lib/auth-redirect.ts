import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppRole, Database } from "@buildx/db/types";
import { safeNext } from "./safe-next";

function isAppRole(value: string): value is AppRole {
  return (
    value === "student" || value === "buildx_admin" || value === "principal" || value === "hod"
  );
}

export function resolveRoleRedirect(
  roles: readonly AppRole[],
  next: string | null | undefined,
  adminUrl: string,
) {
  const requested = safeNext(next, "/", true);
  if (roles.includes("buildx_admin")) {
    try {
      const target = new URL(next ?? "");
      if (target.origin === new URL(adminUrl).origin) return target.toString();
    } catch {
      // Relative student routes are not valid destinations for staff.
    }
    return new URL("/", adminUrl).toString();
  }
  if (roles.some((role) => role !== "student")) return "/forbidden";
  return requested.startsWith("/") ? requested : "/";
}

export async function getRoleRedirect(
  supabase: SupabaseClient<Database>,
  userId: string,
  next: string | null | undefined,
  adminUrl: string,
) {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw error;
  return resolveRoleRedirect(
    (data ?? []).flatMap(({ role }) => (isAppRole(role) ? [role] : [])),
    next,
    adminUrl,
  );
}
