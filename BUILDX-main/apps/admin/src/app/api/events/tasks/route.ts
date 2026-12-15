import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { listActiveAssignees } from '@/lib/auth';
import { listEventRegistrations, listEventTasksForUser, listEventsForUser } from '@/lib/events';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, { allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const [tasks, events, registrations, assignableAdmins] = await Promise.all([
    listEventTasksForUser(auth.user),
    listEventsForUser(auth.user),
    listEventRegistrations(undefined, auth.user),
    listActiveAssignees(),
  ]);

  return NextResponse.json({
    tasks,
    events,
    registrationsCount: registrations.length,
    assignableAdmins,
  });
}
