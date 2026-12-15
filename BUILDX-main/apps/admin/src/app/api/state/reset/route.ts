import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin'] });
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json(
    { error: 'Destructive database resets are disabled in Supabase production mode.' },
    { status: 410 },
  );
}
