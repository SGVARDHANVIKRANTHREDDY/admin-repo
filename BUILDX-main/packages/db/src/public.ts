import { createClient } from "@supabase/supabase-js";
import { supabasePublishableKey, supabaseUrl } from "./config";
import type { Database } from "./database.types";

/**
 * Cookie-less anonymous client for public, cacheable reads (marketing site, OG images, sitemap).
 * Safe inside `'use cache'` functions because it does not touch request data.
 */
export function createPublicClient() {
  return createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
