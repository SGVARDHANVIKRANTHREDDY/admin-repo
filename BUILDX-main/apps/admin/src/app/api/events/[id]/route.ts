import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { listActiveAssignees, listAssignableEventCoordinators } from '@/lib/auth';
import {
  getEventDetailBundle,
  updateEventRecord,
  type CreateOrUpdateEventInput,
} from '@/lib/events';
import { canEditEventDetails, canManageEventPoster } from '@/lib/permissions';
import { sanitizeUserAccountForViewer } from '@/lib/privacy';
import type { EventStatus } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const bundle = await getEventDetailBundle(id, auth.user);
  if (!bundle) {
    return NextResponse.json({ error: 'Event not found or access denied.' }, { status: 404 });
  }

  const canPick =
    auth.user.role === 'super_admin' ||
    auth.user.role === 'admin' ||
    auth.user.role === 'organization_lead';

  return NextResponse.json({
    ...bundle,
    assignableAdmins: canPick
      ? (await listActiveAssignees()).map((u) => sanitizeUserAccountForViewer(u, auth.user))
      : [],
    assignableCoordinators: canPick
      ? (await listAssignableEventCoordinators()).map((u) => sanitizeUserAccountForViewer(u, auth.user))
      : [],
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const bundle = await getEventDetailBundle(id, auth.user);
  if (!bundle) {
    return NextResponse.json({ error: 'Event not found or access denied.' }, { status: 404 });
  }
  try {
    const body = (await req.json()) as Partial<CreateOrUpdateEventInput> & {
      status?: EventStatus;
      cancelledReason?: string;
    };
    const keys = Object.keys(body);
    const posterOnly =
      keys.length > 0 &&
      keys.every((k) => k === 'posterUrl' || k === 'posterFileName');
    const allowed = posterOnly
      ? canManageEventPoster(auth.user, bundle.event)
      : canEditEventDetails(auth.user, bundle.event);
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const event = await updateEventRecord(id, body, auth.user);
    return NextResponse.json({ event });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update event.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
