import { NextRequest, NextResponse } from 'next/server';
import { validateChangePasswordInput } from '@/lib/analytics';
import { requireAuth } from '@/lib/api-guard';
import { getPublicBuildXState } from '@/lib/server-store';
import { updateSupabaseUserPassword } from '@/lib/supabase/auth';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      newPassword?: string;
      confirmPassword?: string;
    };
    const current = await getPublicBuildXState(auth.user);
    const validation = validateChangePasswordInput({
      newPassword: String(body.newPassword ?? ''),
      confirmPassword: String(body.confirmPassword ?? ''),
      minLength: current.settings.security.minPasswordLength,
      requireSpecialChars: current.settings.security.requireSpecialChars,
    });
    if (!validation.valid) {
      return NextResponse.json({ errors: validation.errors }, { status: 400 });
    }

    const updated = await updateSupabaseUserPassword(String(body.newPassword));
    if (!updated.ok) {
      return NextResponse.json(
        { error: updated.error ?? 'Failed to update Supabase password.' },
        { status: 400 },
      );
    }
    const state = await getPublicBuildXState(auth.user);
    return NextResponse.json({ state });
  } catch {
    return NextResponse.json({ error: 'Invalid password payload.' }, { status: 400 });
  }
}
