import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { getPublicBuildXState } from '@/lib/server-store';
import { getTicketDetailBundleForUser, reopenTicketOnServer } from '@/lib/tickets';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;

  try {
    const body = (await req.json()) as { reopeningReason?: string };
    const res = await reopenTicketOnServer(
      id,
      { reopeningReason: String(body.reopeningReason ?? '') },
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
    return NextResponse.json({ error: 'Invalid reopen payload.' }, { status: 400 });
  }
}

