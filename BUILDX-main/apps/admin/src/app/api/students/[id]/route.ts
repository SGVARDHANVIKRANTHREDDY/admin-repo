import { NextRequest, NextResponse } from 'next/server';
import { validateStudentInput } from '@/lib/analytics';
import { requireAuth } from '@/lib/api-guard';
import { canViewAllContactNumbers } from '@/lib/privacy';
import {
  bulkMutateStudents,
  getPublicBuildXState,
  updateStudentRecord,
} from '@/lib/server-store';
import type { AccountStatus, Student } from '@/types/buildx';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as Partial<Student>;
    const current = await getPublicBuildXState(auth.user);
    const existing = current.students.find((s) => s.id === id);
    if (!existing) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }

    const patch: Partial<Student> = {};
    if (
      body.name !== undefined ||
      body.email !== undefined ||
      body.studentId !== undefined ||
      body.departmentCode !== undefined ||
      body.phone !== undefined
    ) {
      const merged = {
        name: String(body.name ?? existing.name),
        email: String(body.email ?? existing.email),
        studentId: String(body.studentId ?? existing.studentId),
        departmentCode: String(body.departmentCode ?? existing.departmentCode),
        phone: String(
          canViewAllContactNumbers(auth.user) && body.phone !== undefined
            ? body.phone
            : (existing.phone ?? ''),
        ),
      };
      const validation = validateStudentInput(merged);
      if (!validation.valid) {
        return NextResponse.json({ errors: validation.errors }, { status: 400 });
      }
      patch.name = merged.name.trim();
      patch.email = merged.email.trim();
      patch.studentId = merged.studentId.trim().toUpperCase();
      patch.departmentCode = merged.departmentCode.trim();
      if (canViewAllContactNumbers(auth.user) && body.phone !== undefined) {
        patch.phone = merged.phone.trim();
      }
    }
    if (body.year !== undefined && [1, 2, 3, 4].includes(Number(body.year))) {
      patch.year = Number(body.year) as 1 | 2 | 3 | 4;
    }
    if (body.status !== undefined && ['Active', 'Inactive', 'Suspended'].includes(body.status)) {
      patch.status = body.status as AccountStatus;
    }

    const updated = await updateStudentRecord(id, patch);
    if (!updated) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }
    const state = await getPublicBuildXState(auth.user);
    return NextResponse.json({ state });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const current = await getPublicBuildXState(auth.user);
  const existing = current.students.find((s) => s.id === id);
  if (!existing) {
    return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
  }
  await bulkMutateStudents([id], { type: 'delete' });
  const state = await getPublicBuildXState(auth.user);
  return NextResponse.json({ state });
}
