import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { canManageImports } from '@/lib/permissions';
import { parseSpreadsheetBuffer } from '@/lib/spreadsheet-engine';

const MAX_SPREADSHEET_BYTES = 20 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageImports(auth.user)) {
    return NextResponse.json({ error: 'Insufficient permissions to import spreadsheets.' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const raw = formData.get('file');
    if (!(raw instanceof File)) {
      return NextResponse.json({ error: 'Select an .xlsx or .csv file to upload.' }, { status: 400 });
    }
    if (raw.size === 0) {
      return NextResponse.json({ error: 'The uploaded spreadsheet file is empty.' }, { status: 400 });
    }
    if (raw.size > MAX_SPREADSHEET_BYTES) {
      return NextResponse.json({ error: 'Spreadsheet exceeds the 20 MB size limit.' }, { status: 400 });
    }

    const buffer = Buffer.from(await raw.arrayBuffer());
    const parsed = parseSpreadsheetBuffer(buffer, raw.name);
    return NextResponse.json({ parseResult: parsed });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to parse the uploaded spreadsheet.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
