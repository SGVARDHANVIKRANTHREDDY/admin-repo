import { NextRequest, NextResponse } from 'next/server';
import { verifyRequestOrigin } from '@/lib/auth';
import {
  activateOrganizationLeadAccount,
  inspectOrganizationInvitationToken,
} from '@/lib/organizations';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')?.trim() ?? '';
  const result = await inspectOrganizationInvitationToken(token);
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  try {
    const body = (await req.json()) as { token?: string };
    return NextResponse.json(await activateOrganizationLeadAccount({ token: body.token ?? '' }));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Account activation failed.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
