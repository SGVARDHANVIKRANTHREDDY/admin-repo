import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { getPublicBuildXState } from '@/lib/server-store';
import { bulkAssignTicketsOnServer } from '@/lib/tickets';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, {
    requireOrigin: true,
    allowedRoles: ['super_admin'],
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      ticketIds?: string[];
      assigneeId?: string;
      note?: string;
    };

    const ticketIds = Array.isArray(body.ticketIds) ? body.ticketIds.map(String) : [];
    const assigneeId = String(body.assigneeId ?? '').trim();
    if (!assigneeId) {
      return NextResponse.json({ error: 'Select an Admin to assign.' }, { status: 400 });
    }

    const res = await bulkAssignTicketsOnServer(
      ticketIds,
      assigneeId,
      auth.user,
      body.note ? String(body.note) : undefined,
    );
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }

    const state = await getPublicBuildXState(auth.user);
    return NextResponse.json({ updatedCount: res.updatedCount, state });
  } catch {
    return NextResponse.json({ error: 'Invalid bulk assignment request.' }, { status: 400 });
  }
}

