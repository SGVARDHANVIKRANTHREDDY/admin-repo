import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { listActiveAssignees, listAssignableEventCoordinators } from '@/lib/auth';
import {
  createEventRecord,
  getEventSummaryStatsForUser,
  listEventsForUser,
  type CreateOrUpdateEventInput,
} from '@/lib/events';
import { canCreateOrPublishEvent } from '@/lib/permissions';
import { sanitizeUserAccountForViewer } from '@/lib/privacy';
import { listEventsFromSupabase } from '@/lib/queries/events';
import { listSupabaseActiveAssignees, listSupabaseAllProfiles } from '@/lib/supabase/auth';
import { getDataBackendMode } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  if (getDataBackendMode() === 'supabase') {
    const events = await listEventsFromSupabase(auth.user);
    const today = new Date().toISOString().slice(0, 10);
    const stats = {
      totalEvents: events.length,
      upcomingEvents: events.filter(
        (e) => (e.status === 'Published' || e.status === 'Ongoing') && e.eventDate >= today,
      ).length,
      publishedEvents: events.filter((e) => e.status === 'Published').length,
      activeRegistrations: events.reduce((acc, e) => acc + (e.registrationCount ?? 0), 0),
      completedEvents: events.filter((e) => e.status === 'Completed').length,
      cancelledEvents: events.filter((e) => e.status === 'Cancelled').length,
      openTasks: 0,
      overdueTasks: 0,
      certificatesIssued: events.reduce((acc, e) => acc + (e.certificatesIssuedCount ?? 0), 0),
    };
    const canPickAssignees =
      auth.user.role === 'super_admin' ||
      auth.user.role === 'admin' ||
      auth.user.role === 'organization_lead';
    const assignableAdmins = canPickAssignees
      ? (await listSupabaseActiveAssignees()).map((u) => sanitizeUserAccountForViewer(u, auth.user))
      : [];
    const assignableCoordinators = canPickAssignees
      ? (await listSupabaseAllProfiles())
          .filter((u) => u.active && u.role !== 'student')
          .map((u) => sanitizeUserAccountForViewer(u, auth.user))
      : [];
    return NextResponse.json({ events, stats, assignableAdmins, assignableCoordinators });
  }

  const events = await listEventsForUser(auth.user);
  const stats = await getEventSummaryStatsForUser(auth.user);
  const canPick =
    auth.user.role === 'super_admin' ||
    auth.user.role === 'admin' ||
    auth.user.role === 'organization_lead';
  const assignableAdmins = canPick
    ? (await listActiveAssignees()).map((u) => sanitizeUserAccountForViewer(u, auth.user))
    : [];
  const assignableCoordinators = canPick
    ? (await listAssignableEventCoordinators()).map((u) => sanitizeUserAccountForViewer(u, auth.user))
    : [];

  return NextResponse.json({
    events,
    stats,
    assignableAdmins,
    assignableCoordinators,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as CreateOrUpdateEventInput;
    if (!canCreateOrPublishEvent(auth.user, body.organizationId)) {
      return NextResponse.json(
        { error: 'Only Super Admin or scoped Organization Leads can create events.' },
        { status: 403 },
      );
    }
    const event = await createEventRecord(body, auth.user);
    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create event.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
