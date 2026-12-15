import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  getOrganizationBundle,
  sendOrganizationLeadInvitation,
} from '@/lib/organizations';
import { canManageOrganizationDirect } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!canManageOrganizationDirect(auth.user, id)) {
    return NextResponse.json(
      { error: 'Only Super Admin accounts can send lead invitations.' },
      { status: 403 },
    );
  }

  try {
    const body = (await req.json()) as { memberId?: string };
    if (!body.memberId) {
      return NextResponse.json({ error: 'memberId is required.' }, { status: 400 });
    }
    const result = await sendOrganizationLeadInvitation(
      id,
      body.memberId,
      req.nextUrl.origin,
      auth.user,
    );
    const bundle = await getOrganizationBundle(id, auth.user);
    return NextResponse.json({ ...result, bundle }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to send invitation.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
