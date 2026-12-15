import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { getTicketDetailBundleForUser, retryTicketEmailDeliveryOnServer } from '@/lib/tickets';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;

  try {
    const body = (await req.json()) as { deliveryId?: string };
    const deliveryId = String(body.deliveryId ?? '').trim();
    if (!deliveryId) {
      return NextResponse.json({ error: 'Delivery ID is required.' }, { status: 400 });
    }

    const res = await retryTicketEmailDeliveryOnServer(id, deliveryId, auth.user);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }

    const detail = await getTicketDetailBundleForUser(id, auth.user);
    return NextResponse.json({
      delivery: res.delivery,
      bundle: detail.status === 200 ? detail.bundle : undefined,
    });
  } catch {
    return NextResponse.json({ error: 'Invalid retry request.' }, { status: 400 });
  }
}

