import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

function firstConfigured(...values: (string | undefined)[]) {
  return values.map((value) => value?.trim()).find((value) => Boolean(value));
}

const url = firstConfigured(import.meta.env.VITE_SUPABASE_URL);
const publishableKey = firstConfigured(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);

export const publicSupabase: SupabaseClient | null =
  url && publishableKey
    ? createBrowserClient(url, publishableKey, {
        cookieOptions: {
          domain: import.meta.env.PROD
            ? firstConfigured(import.meta.env.VITE_COOKIE_DOMAIN)
            : undefined,
          path: "/",
          sameSite: "lax",
          secure: import.meta.env.PROD,
        },
      })
    : null;
