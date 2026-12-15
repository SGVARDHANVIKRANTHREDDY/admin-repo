import { NextRequest, NextResponse } from 'next/server';
import { verifyRequestOrigin } from '@/lib/auth';
import { requestSupabasePasswordResetEmail } from '@/lib/supabase/auth';
import { SupabaseConfigError } from '@/lib/supabase/env';

export async function POST(req: NextRequest) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { email?: string };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid institutional email address.' },
        { status: 400 },
      );
    }

    const result = await requestSupabasePasswordResetEmail(
      email,
      `${req.nextUrl.origin}/`,
    );

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error ?? 'Unable to send password reset email.' },
        { status: 400 },
      );
    }

    // Non-enumerating confirmation message
    return NextResponse.json({
      ok: true,
      message:
        'If an active BuildX account exists for that email, a password reset link has been dispatched.',
    });
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      return NextResponse.json(
        { error: err.message, missingVars: err.missingVars },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: 'Unable to process password reset request.' }, { status: 400 });
  }
}
