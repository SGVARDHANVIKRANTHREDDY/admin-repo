import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { retryFailedEmailBatchItems } from '@/lib/email-batches';
import { userHasPermission } from '@/lib/permissions';
import { SYSTEM_ROLES } from '@/lib/config/platform';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  if (!userHasPermission(SYSTEM_ROLES, auth.user, 'email:send')) {
    return NextResponse.json({ error: 'Permission email:send is required.' }, { status: 403 });
  }

  const { id } = await context.params;
  let includeQueued = false;
  try {
    const body = (await req.json()) as { includeQueued?: boolean };
    includeQueued = Boolean(body?.includeQueued);
  } catch {
    includeQueued = false;
  }

  const result = await retryFailedEmailBatchItems(id, auth.user, { includeQueued });
  if (!result) {
    return NextResponse.json({ error: 'Dispatch batch not found.' }, { status: 404 });
  }
  return NextResponse.json(result);
}
