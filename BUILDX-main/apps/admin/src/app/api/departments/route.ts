import { NextRequest, NextResponse } from 'next/server';
import { validateDepartmentInput } from '@/lib/analytics';
import { guardMutation, requireStaffAuth } from '@/lib/api-guard';
import { createDepartmentRecord, getPublicBuildXState } from '@/lib/server-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireStaffAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const state = await getPublicBuildXState(auth.user);
  return NextResponse.json({ departments: state.departments });
}

export async function POST(req: NextRequest) {
  const denied = await guardMutation(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      code?: string;
      name?: string;
      establishedYear?: number;
      building?: string;
      hodName?: string | null;
      hodEmail?: string | null;
    };

    const establishedYear = Number(body.establishedYear ?? 2026);
    const validation = validateDepartmentInput({
      code: String(body.code ?? ''),
      name: String(body.name ?? ''),
      establishedYear,
    });
    if (!validation.valid) {
      return NextResponse.json({ errors: validation.errors }, { status: 400 });
    }

    const state = await createDepartmentRecord({
      code: String(body.code).trim().toUpperCase(),
      name: String(body.name).trim(),
      establishedYear,
      building: String(body.building ?? '').trim() || 'Academic Block',
      hodName: body.hodName ? String(body.hodName).trim() || null : null,
      hodEmail: body.hodEmail ? String(body.hodEmail).trim() || null : null,
      studentCount: 0,
      projectCount: 0,
      status: 'Active',
    });

    return NextResponse.json({ state }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
