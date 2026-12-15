import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  createAndDispatchPersonalizedEmailBatch,
  getEmailDispatchBatchWithItems,
  listEmailDispatchBatches,
} from '@/lib/email-batches';
import { canManageImports, userHasPermission } from '@/lib/permissions';
import { SYSTEM_ROLES } from '@/lib/config/platform';
import type { EmailAttachmentMeta, ImportMappedRecord } from '@/types/buildx';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, { allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  if (
    !userHasPermission(SYSTEM_ROLES, auth.user, 'email:send') &&
    !canManageImports(auth.user)
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const batchId = req.nextUrl.searchParams.get('id')?.trim();
  if (batchId) {
    const found = await getEmailDispatchBatchWithItems(batchId);
    if (!found) {
      return NextResponse.json({ error: 'Dispatch batch not found.' }, { status: 404 });
    }
    return NextResponse.json(found);
  }

  return NextResponse.json({ batches: await listEmailDispatchBatches(30) });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  if (!userHasPermission(SYSTEM_ROLES, auth.user, 'email:send')) {
    return NextResponse.json({ error: 'Permission email:send is required.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      subjectTemplate?: string;
      bodyTemplate?: string;
      audienceSummary?: string;
      records?: ImportMappedRecord[];
      attachments?: EmailAttachmentMeta[];
      ignoreUnmappedWarnings?: boolean;
    };

    const result = await createAndDispatchPersonalizedEmailBatch(
      {
        subjectTemplate: body.subjectTemplate ?? '',
        bodyTemplate: body.bodyTemplate ?? '',
        audienceSummary: body.audienceSummary ?? 'Mapped Spreadsheet Import',
        records: Array.isArray(body.records) ? body.records : [],
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        ignoreUnmappedWarnings: Boolean(body.ignoreUnmappedWarnings),
      },
      auth.user,
    );

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to dispatch batch.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
