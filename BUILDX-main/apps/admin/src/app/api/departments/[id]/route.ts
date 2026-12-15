import { NextRequest, NextResponse } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { updateDepartmentRecord } from '@/lib/server-store';
import type { Department } from '@/types/buildx';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const denied = await guardMutation(req);
  if (denied) return denied;
  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      mode?: 'assign_hod' | 'toggle_status' | 'patch';
      hodName?: string;
      hodEmail?: string;
      patch?: Partial<Department>;
    };

    if (body.mode === 'assign_hod') {
      const hodName = String(body.hodName ?? '').trim();
      const hodEmail = String(body.hodEmail ?? '').trim();
      if (!hodName || !hodEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(hodEmail)) {
        return NextResponse.json(
          { error: 'Both HOD name and valid institutional email are required.' },
          { status: 400 },
        );
      }
      const state = await updateDepartmentRecord(id, {
        mode: 'assign_hod',
        hodName,
        hodEmail,
      });
      if (!state) return NextResponse.json({ error: 'Department not found.' }, { status: 404 });
      return NextResponse.json({ state });
    }

    if (body.mode === 'toggle_status') {
      const state = await updateDepartmentRecord(id, { mode: 'toggle_status' });
      if (!state) return NextResponse.json({ error: 'Department not found.' }, { status: 404 });
      return NextResponse.json({ state });
    }

    if (body.patch && typeof body.patch === 'object') {
      const safePatch: Partial<Department> = {};
      if (typeof body.patch.name === 'string' && body.patch.name.trim()) {
        safePatch.name = body.patch.name.trim();
      }
      if (typeof body.patch.building === 'string' && body.patch.building.trim()) {
        safePatch.building = body.patch.building.trim();
      }
      if (
        typeof body.patch.establishedYear === 'number' &&
        Number.isFinite(body.patch.establishedYear) &&
        body.patch.establishedYear >= 1900 &&
        body.patch.establishedYear <= 2030
      ) {
        safePatch.establishedYear = body.patch.establishedYear;
      }
      const state = await updateDepartmentRecord(id, { mode: 'patch', patch: safePatch });
      if (!state) return NextResponse.json({ error: 'Department not found.' }, { status: 404 });
      return NextResponse.json({ state });
    }

    return NextResponse.json({ error: 'Invalid department update mode.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
