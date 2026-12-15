import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { getPublicBuildXState } from '@/lib/server-store';
import { getTicketDetailBundleForUser, resolveTicketOnServer } from '@/lib/tickets';
import { TICKET_RESOLUTION_TYPES } from '@/lib/tickets-helpers';
import type { TicketResolutionType } from '@/types/buildx';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      resolutionType?: TicketResolutionType;
      resolutionReason?: string;
    };
    const resolutionType = body.resolutionType ?? 'Fixed';
    if (!TICKET_RESOLUTION_TYPES.includes(resolutionType)) {
      return NextResponse.json({ error: 'Invalid resolution type.' }, { status: 400 });
    }

    const res = await resolveTicketOnServer(
      id,
      {
        resolutionType,
        resolutionReason: String(body.resolutionReason ?? ''),
      },
      auth.user,
    );
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }

    const detail = await getTicketDetailBundleForUser(id, auth.user);
    const state = await getPublicBuildXState(auth.user);
    return NextResponse.json({
      ticket: res.ticket,
      bundle: detail.status === 200 ? detail.bundle : undefined,
      state,
    });
  } catch {
    return NextResponse.json({ error: 'Invalid resolution payload.' }, { status: 400 });
  }
}

