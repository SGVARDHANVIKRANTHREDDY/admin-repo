import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { assertSupabasePublicConfig, getDataBackendMode } from '@/lib/supabase/env';
import type { Database } from '@/types/database';

export async function updateSupabaseSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({
    request,
  });

  if (getDataBackendMode() !== 'supabase') {
    return response;
  }

  let url: string;
  let publishableKey: string;
  try {
    const cfg = assertSupabasePublicConfig();
    url = cfg.url;
    publishableKey = cfg.publishableKey;
  } catch {
    return response;
  }

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Always call auth.getUser() so expired access tokens refresh cleanly via SSR cookies.
  await supabase.auth.getUser();
  return response;
}
