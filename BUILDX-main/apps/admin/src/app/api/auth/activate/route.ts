import { NextRequest, NextResponse } from 'next/server';
import { verifyRequestOrigin } from '@/lib/auth';
import {
  activateOrganizationLeadAccount,
  inspectOrganizationInvitationToken,
} from '@/lib/organizations';
import { signInWithSupabasePassword } from '@/lib/supabase/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')?.trim() ?? '';
  if (!token) {
    return NextResponse.json({ valid: false, reason: 'Missing activation token.' }, { status: 400 });
  }
  const result = await inspectOrganizationInvitationToken(token);
  return NextResponse.json(result, { status: result.valid ? 200 : 400 });
}

export async function POST(req: NextRequest) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as { token?: string; password?: string };
    if (!body.token?.trim() || !body.password) {
      return NextResponse.json(
        { error: 'Activation token and password are required.' },
        { status: 400 },
      );
    }

    const { user, invitation } = await activateOrganizationLeadAccount({
      token: body.token.trim(),
      password: body.password,
    });

    const signInResult = await signInWithSupabasePassword(user.email, body.password);
    if (!signInResult.ok) {
      return NextResponse.json(
        { error: signInResult.error ?? 'Account activated, please sign in.' },
        { status: 200 },
      );
    }
    return NextResponse.json({ user: signInResult.user ?? user, invitation });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Account activation failed.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
