import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  getEventById,
  listEventRegistrations,
  registerStudentForEvent,
  updateRegistrationStatus,
} from '@/lib/events';
import { canManageEventRegistrationsAndAttendance } from '@/lib/permissions';
import { canViewAllContactNumbers } from '@/lib/privacy';
import type { CertificateCategory, EventRegistrationStatus } from '@/types/buildx';

export const dynamic = 'force-dynamic';

function csvCell(val: unknown): string {
  const text = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const event = await getEventById(id);
  if (!event) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  }

  const registrations = await listEventRegistrations(id, auth.user);
  if (req.nextUrl.searchParams.get('format') === 'csv') {
    if (!canManageEventRegistrationsAndAttendance(auth.user, event)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const includePhone = canViewAllContactNumbers(auth.user);
    const headers = [
      'Registration Ref',
      'Roll Number',
      'Student Name',
      'Email',
      'Department',
      'Year',
      ...(includePhone ? ['Phone'] : []),
      'Registration Status',
      'Attendance Status',
      'Attendance Marked At',
      'Certificate Category',
      'Registered At',
    ];
    const rows = registrations.map((r) =>
      [
        r.registrationRef,
        r.studentRollNumber,
        r.studentName,
        r.studentEmail,
        r.departmentCode,
        r.academicYear,
        ...(includePhone ? [r.phone ?? ''] : []),
        r.status,
        r.attendanceStatus,
        r.attendanceMarkedAt ?? '',
        r.certificateCategory ?? '',
        r.registeredAt,
      ]
        .map(csvCell)
        .join(','),
    );
    const csv = [headers.map(csvCell).join(','), ...rows].join('\r\n');
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${event.eventCode}-registrations.csv"`,
      },
    });
  }

  return NextResponse.json({ registrations });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      studentName?: string;
      studentEmail?: string;
      studentRollNumber?: string;
      departmentCode?: string;
      academicYear?: number;
      phone?: string;
      customAnswers?: Record<string, string>;
      adminBypassWindow?: boolean;
    };

    const isStudent = auth.user.role === 'student';
    const registration = await registerStudentForEvent({
      eventId: id,
      studentName: isStudent ? auth.user.name : (body.studentName ?? ''),
      studentEmail: isStudent ? auth.user.email : (body.studentEmail ?? ''),
      studentRollNumber: isStudent
        ? (auth.user.studentId ?? body.studentRollNumber ?? '')
        : (body.studentRollNumber ?? ''),
      departmentCode: isStudent
        ? (auth.user.departmentCode ?? body.departmentCode ?? 'CSE')
        : (body.departmentCode ?? 'CSE'),
      academicYear: body.academicYear,
      phone: body.phone,
      studentId: isStudent ? auth.user.studentId : undefined,
      customAnswers: body.customAnswers,
      actor: auth.user,
      adminBypassWindow: !isStudent && Boolean(body.adminBypassWindow),
    });

    return NextResponse.json({ registration }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    const statusCode = message.toLowerCase().includes('duplicate') ? 409 : 400;
    return NextResponse.json({ error: message }, { status: statusCode });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      registrationId?: string;
      status?: EventRegistrationStatus;
      certificateCategory?: CertificateCategory;
    };
    if (!body.registrationId || !body.status) {
      return NextResponse.json(
        { error: 'registrationId and status are required.' },
        { status: 400 },
      );
    }
    const registration = await updateRegistrationStatus(
      id,
      body.registrationId,
      body.status,
      auth.user,
      body.certificateCategory,
    );
    return NextResponse.json({ registration });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update registration.';
    const status = message.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
