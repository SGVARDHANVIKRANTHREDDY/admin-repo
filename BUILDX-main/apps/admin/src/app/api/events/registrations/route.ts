import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { listEventRegistrations, listEventsForUser } from '@/lib/events';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const events = await listEventsForUser(auth.user);
  const eventId = req.nextUrl.searchParams.get('eventId')?.trim() || undefined;
  const visibleEventIds = new Set(events.map((e) => e.id));
  const registrations = (await listEventRegistrations(eventId, auth.user)).filter((r) =>
    visibleEventIds.has(r.eventId),
  );

  return NextResponse.json({ events, registrations });
}
