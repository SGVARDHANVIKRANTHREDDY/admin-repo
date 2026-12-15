import { NextRequest, NextResponse } from 'next/server';
import { formatCsv } from '@/lib/analytics';
import { requireAuth } from '@/lib/api-guard';
import { listBulkMailColumnTemplates } from '@/lib/bulk-mail-templates';
import { canManageImports } from '@/lib/permissions';
import { buildXlsxBufferFromRows } from '@/lib/spreadsheet-engine';
import type { BulkMailColumnConfigField } from '@/types/buildx';

export const dynamic = 'force-dynamic';

function sampleValueForColumnKey(key: string): string {
  switch (key) {
    case 'name':
      return 'Ananya Reddy';
    case 'email':
      return 'ananya.24cs012@buildx.edu';
    case 'roll_number':
      return '24CS012';
    case 'department':
      return 'CSE';
    case 'organization':
      return 'Google Developer Groups';
    case 'domain':
      return 'AI & ML';
    case 'designation':
      return 'Technical Executive';
    case 'event_name':
      return 'AI Agents Hackathon 2026';
    default:
      return `Sample ${key}`;
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      format?: 'csv' | 'xlsx';
      templateId?: string;
      templateName?: string;
      columns?: BulkMailColumnConfigField[];
    };

    let cols = Array.isArray(body.columns) ? body.columns : [];
    let fileBase = body.templateName?.trim() || 'buildx-bulk-mail-template';

    if (cols.length === 0 && body.templateId) {
      const tpl = (await listBulkMailColumnTemplates()).find((t) => t.id === body.templateId);
      if (tpl) {
        cols = tpl.columns;
        fileBase = tpl.name;
      }
    }

    if (cols.length === 0) {
      return NextResponse.json({ error: 'Configure at least one column first.' }, { status: 400 });
    }

    const ordered = [...cols].sort((a, b) => a.order - b.order);
    const headers = ordered.map((c) => c.label);
    const sampleRow = ordered.map((c) => sampleValueForColumnKey(c.key));
    const safeFileName = fileBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').slice(0, 48);

    if (body.format === 'xlsx') {
      const xlsxBuf = buildXlsxBufferFromRows([headers, sampleRow], 'Bulk Mail Recipients');
      return new NextResponse(new Uint8Array(xlsxBuf), {
        status: 200,
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${safeFileName}.xlsx"`,
        },
      });
    }

    const csv = formatCsv(headers, [sampleRow]);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeFileName}.csv"`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to build template download.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
