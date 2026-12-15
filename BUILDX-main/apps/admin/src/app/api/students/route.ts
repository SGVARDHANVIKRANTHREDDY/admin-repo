import { NextRequest, NextResponse } from 'next/server';
import { filterStudents, validateStudentInput } from '@/lib/analytics';
import { requireAuth, requireStaffAuth } from '@/lib/api-guard';
import { sanitizeStudentForViewer } from '@/lib/privacy';
import { createStudentRecord, getPublicBuildXState } from '@/lib/server-store';
import type { AccountStatus } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireStaffAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const state = await getPublicBuildXState(auth.user);
  const { searchParams } = req.nextUrl;
  const q = searchParams.get('q') ?? searchParams.get('query') ?? '';
  const dept = searchParams.get('dept') ?? searchParams.get('department') ?? 'all';
  const year = searchParams.get('year') ?? 'all';
  const status = searchParams.get('status') ?? 'all';
  const students = filterStudents(state.students, q, dept, year, status);
  return NextResponse.json({ students, total: students.length });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      studentId?: string;
      departmentCode?: string;
      year?: number;
      status?: AccountStatus;
      phone?: string;
      gpa?: string;
    };
    const validation = validateStudentInput({
      name: String(body.name ?? ''),
      email: String(body.email ?? ''),
      studentId: String(body.studentId ?? ''),
      departmentCode: String(body.departmentCode ?? ''),
      phone: String(body.phone ?? ''),
    });
    if (!validation.valid) {
      return NextResponse.json({ errors: validation.errors }, { status: 400 });
    }
    const yearNum = Number(body.year);
    const validYear = ([1, 2, 3, 4].includes(yearNum) ? yearNum : 1) as 1 | 2 | 3 | 4;
    const allowedStatuses: AccountStatus[] = ['Active', 'Inactive', 'Suspended'];
    const validStatus: AccountStatus = allowedStatuses.includes(body.status as AccountStatus)
      ? (body.status as AccountStatus)
      : 'Active';

    const { student } = await createStudentRecord({
      name: String(body.name).trim(),
      email: String(body.email).trim(),
      studentId: String(body.studentId).trim().toUpperCase(),
      departmentCode: String(body.departmentCode).trim(),
      year: validYear,
      status: validStatus,
      phone: String(body.phone).trim(),
      gpa: body.gpa ? String(body.gpa).trim() : '8.5',
    });
    const state = await getPublicBuildXState(auth.user);

    return NextResponse.json(
      { state, student: sanitizeStudentForViewer(student, auth.user) },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
