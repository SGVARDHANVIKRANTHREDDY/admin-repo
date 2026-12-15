import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient as createDbBrowserClient } from '@buildx/db/client';
import type { Database } from '@buildx/db/types';

/**
 * Returns the singleton browser Supabase client using the public URL and publishable key.
 */
export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  return createDbBrowserClient() as unknown as SupabaseClient<Database>;
}
