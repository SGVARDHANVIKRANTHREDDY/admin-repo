import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authCookieDomain, supabasePublishableKey, supabaseUrl } from "./config";
import type { Database } from "./database.types";
import { createDevStubClient, isDevAuthBypass } from "./dev-bypass";

/**
 * Per-request server client bound to the caller's session cookies (RLS applies).
 * Use in Server Components, Server Actions and Route Handlers.
 */
export async function createClient() {
  if (isDevAuthBypass()) return createDevStubClient() as unknown as RealServerClient;
  const cookieStore = await cookies();
  return createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) {
            cookieStore.set(name, value, {
              ...options,
              domain: authCookieDomain(),
              path: options.path ?? "/",
              sameSite: options.sameSite ?? "lax",
              secure: process.env.NODE_ENV === "production",
            });
          }
        } catch {
          // Called from a Server Component: proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

type RealServerClient = ReturnType<typeof createServerClient<Database>>;
export type ServerClient = Awaited<ReturnType<typeof createClient>>;
