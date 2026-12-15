import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  deleteImportMappingPreset,
  updateImportMappingPreset,
} from '@/lib/imports-store';
import { canManageImports } from '@/lib/permissions';
import type {
  ImportColumnMappingItem,
  ImportDestinationField,
  ImportPresetScope,
} from '@/types/buildx';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      name?: string;
      scope?: ImportPresetScope;
      description?: string;
      mappings?: ImportColumnMappingItem[];
      customFields?: ImportDestinationField[];
    };
    const updated = await updateImportMappingPreset(id, body);
    if (!updated) {
      return NextResponse.json({ error: 'Mapping preset not found.' }, { status: 404 });
    }
    return NextResponse.json({ preset: updated });
  } catch {
    return NextResponse.json({ error: 'Invalid mapping preset update.' }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
  }

  const { id } = await context.params;
  const deleted = await deleteImportMappingPreset(id);
  if (!deleted) {
    return NextResponse.json({ error: 'Mapping preset not found.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
