import { NextRequest, NextResponse } from 'next/server';
import { getPublicCertificateVerification } from '@/lib/certificates';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  const record = await getPublicCertificateVerification(code);
  if (!record) {
    return NextResponse.json(
      { valid: false, error: 'Certificate ID not found in BuildX Verification Registry.' },
      { status: 404 },
    );
  }
  return NextResponse.json({
    valid: record.validityStatus === 'Valid',
    certificate: record,
  });
}
