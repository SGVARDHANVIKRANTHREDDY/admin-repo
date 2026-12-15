import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  getCertificateById,
  listDeliveryLogsForCertificate,
  sendCertificatesByIds,
} from '@/lib/certificates';
import { getEventById } from '@/lib/events';
import { canGenerateCertificatesForEvent } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const cert = await getCertificateById(id);
  if (!cert) return NextResponse.json({ error: 'Certificate not found.' }, { status: 404 });

  const isOwnerStudent =
    auth.user.role === 'student' &&
    cert.recipientEmail.toLowerCase() === auth.user.email.trim().toLowerCase();
  const evt = cert.eventId ? await getEventById(cert.eventId) : null;
  if (!isOwnerStudent && !canGenerateCertificatesForEvent(auth.user, evt)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({
    certificate: cert,
    logs: await listDeliveryLogsForCertificate(id),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const res = await sendCertificatesByIds([id], auth.user);
    const updated = await getCertificateById(id);
    const logs = await listDeliveryLogsForCertificate(id);
    return NextResponse.json({ ...res, certificate: updated, logs });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send certificate.';
    const status = message.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
