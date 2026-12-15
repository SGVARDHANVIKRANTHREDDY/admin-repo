"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { authCookieOptions, supabasePublishableKey, supabaseUrl } from "./config";

let browserClient: ReturnType<typeof createBrowserClient<Database>> | undefined;

/** Browser client (singleton). Uses the publishable key; RLS applies. */
export function createClient() {
  browserClient ??= createBrowserClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookieOptions: authCookieOptions(),
  });
  return browserClient;
}
