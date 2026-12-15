import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { dispatchEventNotificationsAndReminders } from '@/lib/events';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, {
    requireOrigin: true,
    allowedRoles: ['super_admin', 'admin', 'organization_lead', 'domain_lead'],
  });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      kind?: 'reminder_24h' | 'reminder_2h' | 'announcement' | 'custom_update';
      customSubject?: string;
      customMessage?: string;
    };
    const result = await dispatchEventNotificationsAndReminders(
      id,
      {
        kind: body.kind ?? 'reminder_24h',
        customSubject: body.customSubject,
        customMessage: body.customMessage,
      },
      auth.user,
    );
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to dispatch reminders.';
    const status = message.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
