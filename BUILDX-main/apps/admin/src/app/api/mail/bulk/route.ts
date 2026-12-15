import { NextRequest, NextResponse } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { bulkMutateMailOnServer, type BulkMailAction } from '@/lib/server-store';

const ALLOWED_BULK_ACTIONS: BulkMailAction[] = [
  'mark_read',
  'mark_unread',
  'star',
  'unstar',
  'move_to_trash',
  'restore',
  'delete_forever',
  'empty_trash',
];

export async function POST(req: NextRequest) {
  const denied = await guardMutation(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      ids?: string[];
      action?: BulkMailAction;
    };

    const action = body.action;
    if (!action || !ALLOWED_BULK_ACTIONS.includes(action)) {
      return NextResponse.json({ error: 'Unsupported bulk mail action.' }, { status: 400 });
    }

    const ids = Array.isArray(body.ids)
      ? body.ids.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];

    if (action !== 'empty_trash' && ids.length === 0) {
      return NextResponse.json({ error: 'Select at least one message.' }, { status: 400 });
    }

    const state = await bulkMutateMailOnServer(ids, action);
    return NextResponse.json({ state });
  } catch {
    return NextResponse.json({ error: 'Invalid bulk mail request.' }, { status: 400 });
  }
}
