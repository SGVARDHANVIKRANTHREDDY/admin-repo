import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { verifyRequestOrigin } from '@/lib/auth';
import { recordSignOutEvent } from '@/lib/server-store';
import { signOutSupabaseSession } from '@/lib/supabase/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  // Allow clearing missing-profile or deactivated Supabase Auth sessions cleanly.
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const auth = await requireAuth(req, { requireOrigin: true });

  if (auth.errorResponse && !authData.user) {
    return auth.errorResponse;
  }

  await signOutSupabaseSession();

  if (!auth.errorResponse && auth.user) {
    const state = await recordSignOutEvent();
    return NextResponse.json({
      signedOut: true,
      authState: 'signed_out',
      platformName: state.settings.general.platformName,
      hasCustomPassword: Boolean(auth.user.hasPassword),
    });
  }

  return NextResponse.json({
    signedOut: true,
    authState: 'signed_out',
    platformName: 'BuildX',
    hasCustomPassword: true,
  });
}
