import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { resolveVerifiedAttachmentsOnServer } from '@/lib/email-attachments';
import { getPublicBuildXState } from '@/lib/server-store';
import { addTicketMessageOnServer, getTicketDetailBundleForUser } from '@/lib/tickets';
import type { EmailAttachmentMeta } from '@/types/buildx';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      body?: string;
      visibility?: 'public' | 'internal';
      requestMoreInfo?: boolean;
      attachments?: EmailAttachmentMeta[];
    };

    const visibility = body.visibility === 'internal' ? 'internal' : 'public';
    const verifiedAtt = await resolveVerifiedAttachmentsOnServer(body.attachments);
    if (verifiedAtt.error) {
      return NextResponse.json({ error: verifiedAtt.error }, { status: 400 });
    }

    const res = await addTicketMessageOnServer(
      id,
      {
        body: String(body.body ?? ''),
        visibility,
        requestMoreInfo: Boolean(body.requestMoreInfo),
        attachments: verifiedAtt.attachments,
      },
      auth.user,
    );

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }

    const detail = await getTicketDetailBundleForUser(id, auth.user);
    const state = await getPublicBuildXState(auth.user);
    return NextResponse.json({
      message: res.message,
      emailDelivery: res.emailDelivery,
      bundle: detail.status === 200 ? detail.bundle : undefined,
      state,
    });
  } catch {
    return NextResponse.json({ error: 'Invalid message payload.' }, { status: 400 });
  }
}

