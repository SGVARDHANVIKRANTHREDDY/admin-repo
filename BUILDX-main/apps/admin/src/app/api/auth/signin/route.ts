import { NextRequest, NextResponse } from 'next/server';
import { verifyRequestOrigin } from '@/lib/auth';
import { getPublicBuildXState } from '@/lib/server-store';
import { signInWithSupabasePassword } from '@/lib/supabase/auth';

export async function POST(req: NextRequest) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      identifier?: string;
      email?: string;
      password?: string;
    };
    const identifier =
      typeof body.identifier === 'string'
        ? body.identifier
        : typeof body.email === 'string'
          ? body.email
          : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const check = await signInWithSupabasePassword(identifier, password);
    if (!check.ok || !check.user) {
      return NextResponse.json(
        {
          error: check.error ?? 'Authentication failed.',
          authState: check.authState,
          authEmail: check.authEmail,
          missingProfile: check.authState === 'missing_profile',
          inactiveProfile: check.authState === 'inactive_profile',
          requiresPassword: true,
          requiresPasswordReset: check.requiresPasswordReset,
        },
        {
          status:
            check.authState === 'missing_profile' || check.authState === 'inactive_profile'
              ? 403
              : 401,
        },
      );
    }

    const state = await getPublicBuildXState(check.user);
    return NextResponse.json({
      ok: true,
      signedOut: false,
      authState: 'authenticated',
      state,
      user: check.user,
    });
  } catch {
    return NextResponse.json({ error: 'Invalid sign-in request.' }, { status: 400 });
  }
}
