import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  createImportMappingPreset,
  listImportMappingPresets,
  recordImportJobInDb,
} from '@/lib/imports-store';
import { canManageImports } from '@/lib/permissions';
import type {
  ImportColumnMappingItem,
  ImportDestinationField,
  ImportPresetScope,
  ImportValidationSummary,
} from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
  }

  const scopeParam = req.nextUrl.searchParams.get('scope') as ImportPresetScope | null;
  const presets = await listImportMappingPresets(scopeParam ?? undefined);
  return NextResponse.json({ presets });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      action?: 'save_preset' | 'record_job';
      name?: string;
      scope?: ImportPresetScope;
      description?: string;
      mappings?: ImportColumnMappingItem[];
      customFields?: ImportDestinationField[];
      fileName?: string;
      worksheetName?: string;
      summary?: ImportValidationSummary;
    };

    if (body.action === 'record_job') {
      if (!body.fileName || !body.worksheetName || !body.summary) {
        return NextResponse.json({ error: 'Missing import job metadata.' }, { status: 400 });
      }
      const jobId = await recordImportJobInDb(auth.user, {
        scope: body.scope ?? 'shared',
        fileName: body.fileName,
        worksheetName: body.worksheetName,
        summary: body.summary,
      });
      return NextResponse.json({ jobId }, { status: 201 });
    }

    const name = String(body.name ?? '').trim();
    if (!name) {
      return NextResponse.json({ error: 'Preset name is required.' }, { status: 400 });
    }
    const mappings = Array.isArray(body.mappings) ? body.mappings : [];
    if (mappings.length === 0) {
      return NextResponse.json({ error: 'Configure at least one mapped column before saving.' }, { status: 400 });
    }

    const preset = await createImportMappingPreset(auth.user, {
      name,
      scope: body.scope ?? 'shared',
      description: body.description,
      mappings,
      customFields: body.customFields,
    });
    return NextResponse.json({ preset }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid import preset request.' }, { status: 400 });
  }
}
