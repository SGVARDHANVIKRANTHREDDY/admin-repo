import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { getEventById, transitionEventLifecycle } from '@/lib/events';
import { canCreateOrPublishEvent } from '@/lib/permissions';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const existing = await getEventById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
    }
    if (!canCreateOrPublishEvent(auth.user, existing.organizationId)) {
      return NextResponse.json(
        { error: 'Only Super Admin or scoped Organization Lead accounts can change event publication lifecycle.' },
        { status: 403 },
      );
    }
    const body = (await req.json()) as {
      action?: 'publish' | 'cancel' | 'archive' | 'complete';
      reason?: string;
    };
    const action = body.action ?? 'publish';
    const result = await transitionEventLifecycle(id, action, auth.user, body.reason);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to transition event status.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
