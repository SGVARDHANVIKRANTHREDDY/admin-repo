import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  bulkGenerateCertificates,
  getEligibleEventParticipants,
  listCertificateTemplates,
  listCertificatesForUser,
  type BulkGenerateCertificatesInput,
} from '@/lib/certificates';
import { listEventsForUser } from '@/lib/events';
import {
  listCertificatesFromSupabase,
  listCertificateTemplatesFromSupabase,
} from '@/lib/queries/certificates';
import { listEventsFromSupabase } from '@/lib/queries/events';
import { getDataBackendMode } from '@/lib/supabase/env';
import type { CertificateCategory, ImportMappedRecord } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const eventId = req.nextUrl.searchParams.get('eventId')?.trim() || undefined;
  const fetchEligible = req.nextUrl.searchParams.get('eligible') === 'true';

  if (fetchEligible && eventId) {
    try {
      const dept = req.nextUrl.searchParams.get('department')?.trim() || 'ALL';
      const category = req.nextUrl.searchParams.get('category')?.trim() || 'ALL';
      const onlyMissing = req.nextUrl.searchParams.get('onlyMissing') === 'true';
      const data = await getEligibleEventParticipants(eventId, auth.user, {
        department: dept,
        certificateCategory: category,
        onlyMissingCertificate: onlyMissing,
      });
      return NextResponse.json(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch participants.';
      return NextResponse.json({ error: msg }, { status: 403 });
    }
  }

  if (getDataBackendMode() === 'supabase' && !fetchEligible) {
    const [certificates, templates, events] = await Promise.all([
      listCertificatesFromSupabase(auth.user, { eventId }),
      listCertificateTemplatesFromSupabase(),
      listEventsFromSupabase(auth.user),
    ]);
    return NextResponse.json({ certificates, templates, events });
  }

  const [certificates, templates, events] = await Promise.all([
    listCertificatesForUser(auth.user, eventId),
    listCertificateTemplates(),
    listEventsForUser(auth.user),
  ]);

  return NextResponse.json({
    certificates,
    templates,
    events,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      eventId?: string;
      eventName?: string;
      eventDate?: string;
      templateId?: string;
      category?: CertificateCategory;
      customCategoryLabel?: string;
      source?: 'event_registrations' | 'spreadsheet_import';
      registrationIds?: string[];
      importedRecords?: ImportMappedRecord[];
      regenerate?: boolean;
      sendEmailNow?: boolean;
    };

    if (!body.templateId) {
      return NextResponse.json({ error: 'Select a certificate template.' }, { status: 400 });
    }

    const input: BulkGenerateCertificatesInput = {
      eventId: body.eventId || undefined,
      eventName: body.eventName,
      eventDate: body.eventDate,
      templateId: body.templateId,
      category: body.category ?? 'Participation Certificate',
      customCategoryLabel: body.customCategoryLabel,
      source: body.source ?? 'event_registrations',
      registrationIds: body.registrationIds,
      importedRecords: body.importedRecords,
      regenerate: Boolean(body.regenerate),
      sendEmailNow: Boolean(body.sendEmailNow),
      originBaseUrl: req.nextUrl.origin,
    };

    const result = await bulkGenerateCertificates(input, auth.user);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Certificate generation failed.';
    const status = message.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
