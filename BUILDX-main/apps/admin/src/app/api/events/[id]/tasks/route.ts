import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  createEventTask,
  listEventTasksForUser,
  updateEventTask,
} from '@/lib/events';
import type { EventTaskPriority, EventTaskStatus } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const tasks = await listEventTasksForUser(auth.user, id);
  return NextResponse.json({ tasks });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      title?: string;
      description?: string;
      assignedAdminId?: string;
      priority?: EventTaskPriority;
      startDate?: string;
      dueDate?: string;
    };
    const task = await createEventTask(
      id,
      {
        title: body.title ?? '',
        description: body.description ?? '',
        assignedAdminId: body.assignedAdminId,
        priority: body.priority ?? 'Normal',
        startDate: body.startDate ?? '',
        dueDate: body.dueDate ?? '',
      },
      auth.user,
    );
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create task.';
    const status = message.toLowerCase().includes('authorized') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      taskId?: string;
      status?: EventTaskStatus;
      assignedAdminId?: string;
      priority?: EventTaskPriority;
      dueDate?: string;
      completionNotes?: string;
    };
    if (!body.taskId) {
      return NextResponse.json({ error: 'taskId is required.' }, { status: 400 });
    }
    const task = await updateEventTask(
      id,
      body.taskId,
      {
        status: body.status,
        assignedAdminId: body.assignedAdminId,
        priority: body.priority,
        dueDate: body.dueDate,
        completionNotes: body.completionNotes,
      },
      auth.user,
    );
    return NextResponse.json({ task });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update task.';
    const status = message.toLowerCase().includes('authorized') || message.toLowerCase().includes('super admin')
      ? 403
      : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
