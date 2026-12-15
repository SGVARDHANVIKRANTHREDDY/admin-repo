import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  sendOfficialOrganizationEmails,
  type OfficialOrgEmailInput,
} from '@/lib/organizations';
import { canSendOfficialOrganizationEmails } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  if (!canSendOfficialOrganizationEmails(auth.user)) {
    return NextResponse.json(
      { error: 'Only Super Admin accounts can send official organization communications.' },
      { status: 403 },
    );
  }

  try {
    const { id } = await context.params;
    const body = (await req.json()) as OfficialOrgEmailInput;
    const result = await sendOfficialOrganizationEmails(id, body, auth.user);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to dispatch official emails.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
