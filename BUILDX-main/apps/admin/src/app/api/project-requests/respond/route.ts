import { NextRequest, NextResponse } from 'next/server';
import {
  lookupProjectRequestByToken,
  respondToProjectRequestToken,
} from '@/lib/project-requests';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? '';
  const result = await lookupProjectRequestByToken(token);
  return NextResponse.json(result, { status: result.valid ? 200 : 404 });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      token?: string;
      decision?: 'Approved' | 'Rejected';
      note?: string;
    };
    if (!body.token?.trim()) {
      return NextResponse.json({ error: 'Token is required.' }, { status: 400 });
    }
    if (body.decision !== 'Approved' && body.decision !== 'Rejected') {
      return NextResponse.json(
        { error: 'Decision must be Approved or Rejected.' },
        { status: 400 },
      );
    }
    const result = await respondToProjectRequestToken(
      body.token,
      body.decision,
      body.note,
    );
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to record response.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
