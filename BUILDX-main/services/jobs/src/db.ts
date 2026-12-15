import type { AdminClient } from "@buildx/db/admin";
import type { Database } from "@buildx/db/types";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client for the worker. Built here (not via @buildx/db/admin) because that module
 * imports `server-only`, which throws outside a React Server environment.
 */
export function createJobsDb(): AdminClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key)
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
