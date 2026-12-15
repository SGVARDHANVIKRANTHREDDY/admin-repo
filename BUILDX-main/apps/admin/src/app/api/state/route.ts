import { NextRequest, NextResponse } from 'next/server';
import { readSessionFromRequestAsync } from '@/lib/auth';
import { getPublicBuildXState } from '@/lib/server-store';
import { SupabaseConfigError } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const session = await readSessionFromRequestAsync(req);
    if (session.signedOut || !session.user) {
      const state = await getPublicBuildXState(null);
      return NextResponse.json({
        signedOut: true,
        authState: session.authState ?? 'signed_out',
        authEmail: session.authEmail,
        platformName: state.settings.general.platformName,
        hasCustomPassword: Boolean(state.hasCustomPassword),
      });
    }
    const state = await getPublicBuildXState(session.user);
    return NextResponse.json({
      signedOut: false,
      authState: 'authenticated',
      state,
    });
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      return NextResponse.json(
        {
          error: err.message,
          missingVars: err.missingVars,
          backendMode: 'supabase',
        },
        { status: 503 },
      );
    }
    const msg = err instanceof Error ? err.message : 'Unable to load application state.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
