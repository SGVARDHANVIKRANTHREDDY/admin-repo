import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";
import type { Database } from "./database.types";
import { createDevStubClient, isDevAuthBypass } from "./dev-bypass";

/**
 * Service-role client. BYPASSES RLS — server-only, never import from client code.
 * Use only after authorizing the caller (see @buildx/auth requirePermission) or in trusted jobs/webhooks.
 */
export function createAdminClient() {
  if (isDevAuthBypass())
    return createDevStubClient() as unknown as ReturnType<typeof createClient<Database>>;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient<Database>(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type AdminClient = ReturnType<typeof createAdminClient>;
