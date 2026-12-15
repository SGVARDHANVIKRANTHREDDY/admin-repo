import { NextRequest, NextResponse } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { mutateSingleMailOnServer, type SingleMailAction } from '@/lib/server-store';

const ALLOWED_ACTIONS: SingleMailAction[] = [
  'mark_read',
  'mark_unread',
  'toggle_star',
  'move_to_trash',
  'restore',
  'delete_forever',
];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const denied = await guardMutation(req);
  if (denied) return denied;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as { action?: SingleMailAction };
    const action = body.action;
    if (!action || !ALLOWED_ACTIONS.includes(action)) {
      return NextResponse.json({ error: 'Unsupported mail action.' }, { status: 400 });
    }
    const state = await mutateSingleMailOnServer(id, action);
    if (!state) {
      return NextResponse.json({ error: 'Mail message not found.' }, { status: 404 });
    }
    return NextResponse.json({ state });
  } catch {
    return NextResponse.json({ error: 'Invalid mail mutation request.' }, { status: 400 });
  }
}
