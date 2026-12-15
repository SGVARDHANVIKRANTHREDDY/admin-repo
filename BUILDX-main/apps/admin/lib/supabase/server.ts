import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient as createDbServerClient } from '@buildx/db/server';
import { createAdminClient as createDbAdminClient } from '@buildx/db/admin';
import type { Database } from '@buildx/db/types';

/**
 * Per-request cookie-bound Supabase client scoped to the current authenticated user
 * so PostgreSQL Row Level Security policies enforce access controls.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient<Database>> {
  return (await createDbServerClient()) as unknown as SupabaseClient<Database>;
}

/**
 * Privileged server-only Supabase admin client using SUPABASE_SECRET_KEY.
 * Use ONLY for controlled administrative tasks where RLS bypass is required and
 * caller authorization has already been verified.
 */
export function createSupabaseAdminClient(): SupabaseClient<Database> {
  if (!process.env.SUPABASE_SECRET_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    process.env.SUPABASE_SECRET_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  }
  return createDbAdminClient() as unknown as SupabaseClient<Database>;
}
