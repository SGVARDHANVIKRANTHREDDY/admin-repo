import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  deleteBulkMailColumnTemplate,
  listBulkMailColumnTemplates,
  saveBulkMailColumnTemplate,
} from '@/lib/bulk-mail-templates';
import { canManageImports } from '@/lib/permissions';
import type { BulkMailColumnConfigField } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const templates = await listBulkMailColumnTemplates();
  return NextResponse.json({ templates });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      description?: string;
      columns?: BulkMailColumnConfigField[];
    };
    const template = await saveBulkMailColumnTemplate(
      {
        id: body.id,
        name: body.name ?? '',
        description: body.description,
        columns: Array.isArray(body.columns) ? body.columns : [],
      },
      auth.user,
    );
    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to save column template.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'id query parameter is required.' }, { status: 400 });
  }
  const deleted = await deleteBulkMailColumnTemplate(id);
  if (!deleted) {
    return NextResponse.json({ error: 'Column template not found.' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
