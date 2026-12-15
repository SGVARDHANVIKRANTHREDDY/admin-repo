import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  getEventById,
  listEventRegistrations,
  markAttendanceBulk,
} from '@/lib/events';
import { canManageEventRegistrationsAndAttendance } from '@/lib/permissions';
import type { CertificateCategory, EventAttendanceStatus } from '@/types/buildx';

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
  if (!canManageEventRegistrationsAndAttendance(auth.user, event)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const regs = await listEventRegistrations(id, auth.user);
  const headers = [
    'Registration Ref',
    'Roll Number',
    'Student Name',
    'Department',
    'Registration Status',
    'Attendance Status',
    'Marked At',
    'Marked By',
    'QR Token',
  ];
  const rows = regs.map((r) =>
    [
      r.registrationRef,
      r.studentRollNumber,
      r.studentName,
      r.departmentCode,
      r.status,
      r.attendanceStatus,
      r.attendanceMarkedAt ?? '',
      r.attendanceMarkedByName ?? '',
      r.qrCheckInToken,
    ]
      .map(csvCell)
      .join(','),
  );
  const csv = [headers.map(csvCell).join(','), ...rows].join('\r\n');
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${event.eventCode}-attendance.csv"`,
    },
  });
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
      updates?: Array<{
        registrationId: string;
        attendanceStatus: EventAttendanceStatus;
        certificateCategory?: CertificateCategory;
      }>;
      qrToken?: string;
    };
    const result = await markAttendanceBulk(id, body, auth.user);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update attendance.';
    const status = message.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
