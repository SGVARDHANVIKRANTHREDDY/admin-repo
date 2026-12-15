import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { listActiveAssignees } from '@/lib/auth';
import { resolveVerifiedAttachmentsOnServer } from '@/lib/email-attachments';
import { getPublicBuildXState } from '@/lib/server-store';
import { createTicketOnServer, listTicketsForUser } from '@/lib/tickets';
import type {
  EmailAttachmentMeta,
  TicketCategory,
  TicketPriority,
  TicketQueueTab,
  TicketSource,
  TicketStatus,
  TicketTeamDetails,
  TicketType,
} from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = req.nextUrl;
  const queue = (searchParams.get('queue') ?? 'all') as TicketQueueTab;
  const query = searchParams.get('q') ?? '';
  const ticketType = (searchParams.get('ticketType') ?? 'all') as 'all' | TicketType;
  const category = (searchParams.get('category') ?? 'all') as 'all' | TicketCategory;
  const priority = (searchParams.get('priority') ?? 'all') as 'all' | TicketPriority;
  const status = (searchParams.get('status') ?? 'all') as 'all' | TicketStatus;
  const departmentCode = searchParams.get('departmentCode') ?? 'all';
  const assignedAdminId = searchParams.get('assignedAdminId') ?? 'all';
  const source = (searchParams.get('source') ?? 'all') as 'all' | TicketSource;
  const fromDate = searchParams.get('fromDate') ?? '';
  const toDate = searchParams.get('toDate') ?? '';
  const closedRevivedSubTab = (searchParams.get('closedRevivedSubTab') ?? 'all') as
    | 'all'
    | 'Closed'
    | 'Reopened';

  const result = await listTicketsForUser(auth.user, {
    queue,
    query,
    ticketType,
    category,
    priority,
    status,
    departmentCode,
    assignedAdminId,
    source,
    fromDate,
    toDate,
    closedRevivedSubTab,
  });

  const assignees =
    auth.user.role === 'super_admin' || auth.user.role === 'admin'
      ? await listActiveAssignees()
      : [];
  const state = await getPublicBuildXState(auth.user);

  return NextResponse.json({
    tickets: result.tickets,
    stats: result.stats,
    visibleTotal: result.visibleTotal,
    assignees,
    storageHealth: state.storageHealth,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      title?: string;
      description?: string;
      category?: TicketCategory;
      ticketType?: TicketType;
      source?: TicketSource;
      priority?: TicketPriority;
      requesterId?: string;
      requesterName?: string;
      requesterEmail?: string;
      studentId?: string;
      departmentCode?: string;
      contactInfo?: string;
      projectId?: string;
      teamDetails?: TicketTeamDetails;
      assignedAdminId?: string;
      attachments?: EmailAttachmentMeta[];
    };

    const verifiedAtt = await resolveVerifiedAttachmentsOnServer(body.attachments);
    if (verifiedAtt.error) {
      return NextResponse.json({ error: verifiedAtt.error }, { status: 400 });
    }

    const res = await createTicketOnServer(
      {
        title: String(body.title ?? ''),
        description: String(body.description ?? ''),
        category: (body.category ?? 'Other') as TicketCategory,
        ticketType: (body.ticketType ?? 'Student Support') as TicketType,
        source: (body.source ??
          (auth.user.role === 'student' ? 'Student Portal' : 'Admin Created')) as TicketSource,
        priority: (body.priority ?? 'Normal') as TicketPriority,
        requesterId: body.requesterId,
        requesterName: String(body.requesterName ?? auth.user.name),
        requesterEmail: String(body.requesterEmail ?? auth.user.email),
        studentId: body.studentId,
        departmentCode: body.departmentCode,
        contactInfo: body.contactInfo,
        projectId: body.projectId,
        teamDetails: body.teamDetails,
        assignedAdminId: body.assignedAdminId,
        attachments: verifiedAtt.attachments,
      },
      auth.user,
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: res.error, errors: res.errors },
        { status: res.status },
      );
    }

    const state = await getPublicBuildXState(auth.user);
    return NextResponse.json(
      {
        ticket: res.ticket,
        duplicatePrevented: res.duplicatePrevented ?? false,
        state,
      },
      { status: res.duplicatePrevented ? 200 : 201 },
    );
  } catch {
    return NextResponse.json({ error: 'Invalid ticket payload.' }, { status: 400 });
  }
}

