import "server-only";
import { AppError, isAppError } from "@buildx/utils";
import type { Permission } from "@buildx/validators";
import { createSafeActionClient, DEFAULT_SERVER_ERROR_MESSAGE } from "next-safe-action";
import { z } from "zod";
import { can, type Scope } from "./access";
import { getAccess } from "./server";

/**
 * Base client. Every action declares `.metadata({ actionName })` for logs/audit.
 * Pipeline for every action: authenticate → authorize → validate (zod) → execute → audit → revalidate.
 */
export const actionClient = createSafeActionClient({
  defineMetadataSchema: () => z.object({ actionName: z.string() }),
  handleServerError(error, { metadata }) {
    if (isAppError(error)) return error.message;
    console.error(`[action:${metadata?.actionName ?? "unknown"}]`, error);
    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

/** Signed-in users only. Adds `ctx.access`. */
export const authActionClient = actionClient.use(async ({ next }) => {
  const access = await getAccess();
  if (!access) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return next({ ctx: { access } });
});

/** Signed-in users holding `permission` (unscoped check; use `assertCan` for department scope). */
export function permissionActionClient(permission: Permission) {
  return authActionClient.use(async ({ ctx, next }) => {
    if (!can(ctx.access, permission)) {
      throw new AppError("FORBIDDEN", "You don't have permission to do that.");
    }
    return next({ ctx });
  });
}

/** Scoped authorization inside an action body, once the entity (and its department) is loaded. */
export function assertCan(
  access: Parameters<typeof can>[0],
  permission: Permission,
  scope?: Scope,
) {
  if (!can(access, permission, scope))
    throw new AppError("FORBIDDEN", "You don't have permission to do that.");
}
