import 'server-only';

import crypto from 'node:crypto';
import { dispatchPersonalizedEmailItems } from '@/lib/email-transport';
import {
  canViewTicket,
  computeTicketPermissionsForUser,
} from '@/lib/permissions';
import {
  getTicketDetailFromSupabase,
  listTicketsFromSupabase,
  readTicketExtensions,
  TICKET_EXTENSIONS_KEY,
} from '@/lib/queries/tickets';
import type { Json } from '@/types/database';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { enqueueEmailOutboxRows } from '@/lib/supabase/outbox';
import {
  computeTicketSummaryStats,
  filterTickets,
  type TicketFilterCriteria,
  validateCreateTicketInput,
} from '@/lib/tickets-helpers';
import type {
  ProjectStatus,
  ProjectSubmission,
  TicketAttachment,
  TicketCategory,
  TicketDetailBundle,
  TicketEmailDelivery,
  TicketMessage,
  TicketPriority,
  TicketRecord,
  TicketResolutionType,
  TicketSource,
  TicketStatus,
  TicketSummaryStats,
  TicketTeamDetails,
  TicketType,
  UserAccount,
} from '@/types/buildx';

function toDbPriority(priority: TicketPriority | string): string {
  return priority.trim().toLowerCase();
}

function toDbStatus(status: TicketStatus | string): string {
  switch (status) {
    case 'Assigned':
      return 'assigned';
    case 'In Progress':
      return 'in_progress';
    case 'Waiting for Student':
      return 'waiting_for_student';
    case 'Resolved':
      return 'resolved';
    case 'Closed':
      return 'closed';
    case 'Reopened':
      return 'reopened';
    default:
      return 'open';
  }
}

function isUuid(value: string | undefined): boolean {
  return Boolean(
    value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim()),
  );
}

async function allocateTicketNumberSupabase(): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from('buildx_support_tickets')
    .select('id', { count: 'exact', head: true });
  const nextSeq = (count ?? 0) + 1;
  return `BX-TKT-${String(nextSeq).padStart(6, '0')}`;
}

export async function dispatchTicketEmailSupabase(input: {
  ticket: TicketRecord;
  eventType: TicketEmailDelivery['eventType'];
  recipientEmail: string;
  recipientName: string;
  subject: string;
  bodyText: string;
  actorUser: UserAccount;
}): Promise<TicketEmailDelivery> {
  const supabase = await createSupabaseServerClient();
  const state = await loadSupabaseBuildXState(input.actorUser);
  const res = await dispatchPersonalizedEmailItems(
    [
      {
        recipientName: input.recipientName,
        recipientEmail: input.recipientEmail,
        subject: input.subject,
        text: input.bodyText,
      },
    ],
    state.settings.email,
  );

  const delivered = res.outcomes[0]?.status === 'Sent';
  const now = new Date().toISOString();

  const outboxId = await enqueueEmailOutboxRows(supabase, [
    {
      toEmail: input.recipientEmail,
      subject: input.subject,
      textBody: input.bodyText,
      status: delivered ? 'sent' : 'queued',
      sentAt: delivered ? now : null,
      createdBy: input.actorUser.id,
      payload: {
        ticket_id: input.ticket.id,
        ticket_number: input.ticket.ticketNumber,
        event_type: input.eventType,
      },
    },
  ]);

  return {
    id: outboxId ?? crypto.randomUUID(),
    ticketId: input.ticket.id,
    eventType: input.eventType,
    recipients: [input.recipientEmail],
    subject: input.subject,
    deliveryMode: res.deliveryMode,
    status: delivered ? 'sent' : 'queued',
    retryCount: 0,
    lastAttemptAt: now,
    createdAt: now,
  };
}

export async function getRawTicketByIdSupabase(ticketId: string): Promise<TicketRecord | null> {
  const systemViewer: UserAccount = {
    id: 'system-viewer',
    name: 'BuildX Admin',
    email: 'admin@buildx.svce.ac.in',
    role: 'super_admin',
    active: true,
    createdAt: new Date().toISOString(),
  };
  const detail = await getTicketDetailFromSupabase(ticketId, systemViewer);
  return detail?.ticket ?? null;
}

export async function getAllRawTicketsSupabase(): Promise<TicketRecord[]> {
  const systemViewer: UserAccount = {
    id: 'system-viewer',
    name: 'BuildX Admin',
    email: 'admin@buildx.svce.ac.in',
    role: 'super_admin',
    active: true,
    createdAt: new Date().toISOString(),
  };
  return listTicketsFromSupabase(systemViewer);
}

export async function listTicketsForUserSupabase(
  user: UserAccount,
  criteria: TicketFilterCriteria = {},
): Promise<{
  tickets: TicketRecord[];
  stats: TicketSummaryStats;
  visibleTotal: number;
}> {
  const visible = await listTicketsFromSupabase(user);
  const filtered = filterTickets(visible, criteria);
  return {
    tickets: filtered,
    stats: computeTicketSummaryStats(visible),
    visibleTotal: visible.length,
  };
}

export async function getTicketSummaryStatsForUserSupabase(
  user: UserAccount,
): Promise<TicketSummaryStats> {
  const visible = await listTicketsFromSupabase(user);
  return computeTicketSummaryStats(visible);
}

export async function getTicketDetailBundleForUserSupabase(
  ticketId: string,
  user: UserAccount,
): Promise<{ status: 200; bundle: TicketDetailBundle } | { status: 403 | 404; error: string }> {
  const bundle = await getTicketDetailFromSupabase(ticketId, user);
  if (!bundle) {
    const raw = await getRawTicketByIdSupabase(ticketId);
    if (!raw) return { status: 404, error: 'Ticket not found.' };
    if (!canViewTicket(user, raw)) {
      return { status: 403, error: 'Permission denied to view this support ticket.' };
    }
    return { status: 404, error: 'Ticket not found.' };
  }
  return { status: 200, bundle };
}

export async function createTicketInSupabase(
  input: {
    title: string;
    description: string;
    category: TicketCategory;
    ticketType: TicketType;
    source: TicketSource;
    priority: TicketPriority;
    requesterId?: string;
    requesterName: string;
    requesterEmail: string;
    requesterRole?: TicketRecord['requesterRole'];
    studentId?: string;
    departmentCode?: string;
    contactInfo?: string;
    projectId?: string;
    teamDetails?: TicketTeamDetails;
    assignedAdminId?: string;
    attachments?: Array<{
      id: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    }>;
  },
  actorUser: UserAccount,
): Promise<
  | { ok: true; ticket: TicketRecord; duplicatePrevented?: boolean }
  | { ok: false; status: number; error: string; errors?: Record<string, string> }
> {
  const validation = validateCreateTicketInput({
    title: input.title,
    description: input.description,
    ticketType: input.ticketType,
    category: input.category,
    priority: input.priority,
    source: input.source,
    requesterName: input.requesterName,
    requesterEmail: input.requesterEmail,
    projectId: input.projectId,
    teamRequestType: input.teamDetails?.requestType,
  });
  if (!validation.valid) {
    return {
      ok: false,
      status: 400,
      error: Object.values(validation.errors)[0] || 'Invalid ticket details.',
      errors: validation.errors,
    };
  }

  const supabase = await createSupabaseServerClient();
  let submittedBy = isUuid(input.requesterId) ? input.requesterId! : actorUser.id;
  if (!isUuid(input.requesterId) && input.requesterEmail.trim()) {
    const { data: reg } = await supabase
      .from('student_registry')
      .select('id')
      .ilike('college_email', input.requesterEmail.trim())
      .maybeSingle();
    if (reg?.id) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('id')
        .eq('student_registry_id', reg.id)
        .maybeSingle();
      if (prof?.id) submittedBy = prof.id;
    }
  }

  const ticketNumber = await allocateTicketNumberSupabase();
  const assignedTo = isUuid(input.assignedAdminId) ? input.assignedAdminId! : null;
  const status = assignedTo ? 'assigned' : 'open';

  const { data: created, error } = await supabase
    .from('buildx_support_tickets')
    .insert({
      ticket_number: ticketNumber,
      subject: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      priority: toDbPriority(input.priority),
      status,
      submitted_by: submittedBy,
      assigned_to: assignedTo,
    })
    .select('id')
    .single();

  if (error || !created) {
    return { ok: false, status: 500, error: error?.message || 'Failed to create ticket.' };
  }

  const existingExt = await readTicketExtensions(supabase);
  const nextExt = {
    ...existingExt,
    [created.id]: {
      ticketType: input.ticketType,
      source: input.source,
      requesterName: input.requesterName.trim() || undefined,
      requesterEmail: input.requesterEmail.trim().toLowerCase() || undefined,
      requesterRole: input.requesterRole,
      studentId: input.studentId?.trim() || undefined,
      departmentCode: input.departmentCode?.trim() || undefined,
      contactInfo: input.contactInfo?.trim() || undefined,
      projectId: input.projectId,
      teamDetails: input.teamDetails,
    },
  };
  await supabase.from('buildx_platform_settings').upsert(
    {
      setting_key: TICKET_EXTENSIONS_KEY,
      setting_value: nextExt as unknown as NonNullable<Json>,
      updated_by: actorUser.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' },
  );

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actorUser.id,
    action: 'Ticket Created',
    entity_table: 'buildx_support_tickets',
    entity_id: created.id,
    metadata: { newValue: assignedTo ? 'Assigned' : 'New', reasonOrNote: `Created ${ticketNumber}` },
  });

  const detail = await getTicketDetailFromSupabase(created.id, actorUser);
  if (!detail) {
    return { ok: false, status: 500, error: 'Ticket created but could not be loaded.' };
  }
  return { ok: true, ticket: detail.ticket };
}

export async function ensureLinkedProjectReviewTicketSupabase(
  project: ProjectSubmission,
  actorUser: UserAccount,
  requesterEmail?: string,
): Promise<{ ticket: TicketRecord; created: boolean }> {
  const existingTickets = await listTicketsFromSupabase(actorUser);
  const match = existingTickets.find((t) => t.title.includes(project.title));
  if (match) {
    return { ticket: match, created: false };
  }

  const res = await createTicketInSupabase(
    {
      title: `Project Review: ${project.title}`,
      description: project.abstract || `Automated review ticket for ${project.code}.`,
      category: 'Project Submission',
      ticketType: 'Project Review',
      source: 'Project Upload',
      priority: 'Normal',
      requesterId: actorUser.id,
      requesterName: project.studentName,
      requesterEmail: requesterEmail || actorUser.email,
      studentId: project.studentId,
      departmentCode: project.departmentCode,
      projectId: project.id,
    },
    actorUser,
  );
  if (!res.ok) throw new Error(res.error);
  return { ticket: res.ticket, created: true };
}

export async function syncProjectDecisionToLinkedTicketSupabase(
  project: ProjectSubmission,
  projectStatus: ProjectStatus,
  note: string | undefined,
  actorUser?: UserAccount | null,
): Promise<TicketRecord | undefined> {
  if (!actorUser) return undefined;
  const tickets = await listTicketsFromSupabase(actorUser);
  const existing = tickets.find((t) => t.title.includes(project.title));
  if (!existing) return undefined;

  const supabase = await createSupabaseServerClient();
  const statusNote = note
    ? `Project status updated to ${projectStatus}: ${note}`
    : `Project status updated to ${projectStatus}`;

  await supabase.from('buildx_support_messages').insert({
    ticket_id: existing.id,
    sender_id: actorUser.id,
    message: statusNote,
  });

  return existing;
}

export async function syncProjectCommentToLinkedTicketSupabase(
  project: ProjectSubmission,
  commentText: string,
  actorUser?: UserAccount | null,
): Promise<void> {
  if (!actorUser) return;
  const tickets = await listTicketsFromSupabase(actorUser);
  const existing = tickets.find((t) => t.title.includes(project.title));
  if (!existing) return;

  const supabase = await createSupabaseServerClient();
  await supabase.from('buildx_support_messages').insert({
    ticket_id: existing.id,
    sender_id: actorUser.id,
    message: commentText,
  });
}

export async function recordProjectRevisionOnLinkedTicketSupabase(
  project: ProjectSubmission,
  revisionNote: string,
  documentName: string,
  actorUser: UserAccount,
): Promise<TicketRecord> {
  const { ticket } = await ensureLinkedProjectReviewTicketSupabase(
    project,
    actorUser,
    actorUser.email,
  );
  const supabase = await createSupabaseServerClient();
  await supabase
    .from('buildx_support_tickets')
    .update({ status: 'in_progress', updated_at: new Date().toISOString() })
    .eq('id', ticket.id);

  await supabase.from('buildx_support_messages').insert({
    ticket_id: ticket.id,
    sender_id: actorUser.id,
    message: `Revision submitted (${documentName}): ${revisionNote}`,
  });

  const detail = await getTicketDetailFromSupabase(ticket.id, actorUser);
  return detail?.ticket ?? ticket;
}

export async function assignTicketInSupabase(
  ticketId: string,
  assigneeId: string,
  note: string | undefined,
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  const detail = await getTicketDetailFromSupabase(ticketId, actorUser);
  if (!detail) return { ok: false, status: 404, error: 'Ticket not found.' };
  const perms = computeTicketPermissionsForUser(actorUser, detail.ticket);
  if (!perms.canAssign) return { ok: false, status: 403, error: 'Permission denied.' };

  const supabase = await createSupabaseServerClient();
  const nextStatus = detail.ticket.status === 'New' ? 'assigned' : toDbStatus(detail.ticket.status);
  const { error } = await supabase
    .from('buildx_support_tickets')
    .update({
      assigned_to: isUuid(assigneeId) ? assigneeId : null,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', ticketId);

  if (error) return { ok: false, status: 500, error: error.message };

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actorUser.id,
    action: 'Ticket Assigned',
    entity_table: 'buildx_support_tickets',
    entity_id: ticketId,
    metadata: { newValue: assigneeId, reasonOrNote: note ?? undefined },
  });

  const updated = await getTicketDetailFromSupabase(ticketId, actorUser);
  if (!updated) return { ok: false, status: 404, error: 'Ticket reload failed.' };
  return { ok: true, ticket: updated.ticket };
}

export async function bulkAssignTicketsInSupabase(
  ticketIds: string[],
  assigneeId: string,
  note: string | undefined,
  actorUser: UserAccount,
): Promise<{ ok: true; updatedCount: number } | { ok: false; status: number; error: string }> {
  let updatedCount = 0;
  for (const id of ticketIds) {
    const res = await assignTicketInSupabase(id, assigneeId, note, actorUser);
    if (res.ok) updatedCount += 1;
  }
  return { ok: true, updatedCount };
}

export async function updateTicketPriorityInSupabase(
  ticketId: string,
  priority: TicketPriority,
  actorUser: UserAccount,
  note?: string,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  const detail = await getTicketDetailFromSupabase(ticketId, actorUser);
  if (!detail) return { ok: false, status: 404, error: 'Ticket not found.' };
  const perms = computeTicketPermissionsForUser(actorUser, detail.ticket);
  if (!perms.canEdit) return { ok: false, status: 403, error: 'Permission denied.' };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('buildx_support_tickets')
    .update({ priority: toDbPriority(priority), updated_at: new Date().toISOString() })
    .eq('id', ticketId);
  if (error) return { ok: false, status: 500, error: error.message };

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actorUser.id,
    action: 'Priority Updated',
    entity_table: 'buildx_support_tickets',
    entity_id: ticketId,
    metadata: { previousValue: detail.ticket.priority, newValue: priority, reasonOrNote: note },
  });

  const updated = await getTicketDetailFromSupabase(ticketId, actorUser);
  if (!updated) return { ok: false, status: 404, error: 'Ticket reload failed.' };
  return { ok: true, ticket: updated.ticket };
}

export async function updateTicketStatusInSupabase(
  ticketId: string,
  newStatus: TicketStatus,
  note: string | undefined,
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  const detail = await getTicketDetailFromSupabase(ticketId, actorUser);
  if (!detail) return { ok: false, status: 404, error: 'Ticket not found.' };
  const perms = computeTicketPermissionsForUser(actorUser, detail.ticket);
  if (!perms.canEdit) return { ok: false, status: 403, error: 'Permission denied.' };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('buildx_support_tickets')
    .update({ status: toDbStatus(newStatus), updated_at: new Date().toISOString() })
    .eq('id', ticketId);
  if (error) return { ok: false, status: 500, error: error.message };

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actorUser.id,
    action: 'Status Updated',
    entity_table: 'buildx_support_tickets',
    entity_id: ticketId,
    metadata: { previousValue: detail.ticket.status, newValue: newStatus, reasonOrNote: note },
  });

  const updated = await getTicketDetailFromSupabase(ticketId, actorUser);
  if (!updated) return { ok: false, status: 404, error: 'Ticket reload failed.' };
  return { ok: true, ticket: updated.ticket };
}

export async function escalateTicketInSupabase(
  ticketId: string,
  reason: string,
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return updateTicketPriorityInSupabase(ticketId, 'Urgent', actorUser, reason);
}

export async function addTicketMessageInSupabase(
  ticketId: string,
  input: {
    body: string;
    visibility: 'public' | 'internal';
    requestMoreInfo?: boolean;
    attachments?: Array<{ id: string; fileName: string; mimeType: string; sizeBytes: number }>;
    simulateEmailFailure?: boolean;
  },
  actorUser: UserAccount,
): Promise<
  | {
      ok: true;
      ticket: TicketRecord;
      message: TicketMessage;
      emailDelivery?: TicketEmailDelivery | null;
    }
  | { ok: false; status: number; error: string }
> {
  void input.simulateEmailFailure;
  const detail = await getTicketDetailFromSupabase(ticketId, actorUser);
  if (!detail) return { ok: false, status: 404, error: 'Ticket not found.' };
  const perms = computeTicketPermissionsForUser(actorUser, detail.ticket);
  if (input.visibility === 'public' && !perms.canReply) {
    return { ok: false, status: 403, error: 'Permission denied.' };
  }
  if (input.visibility === 'internal' && !perms.canInternalNote) {
    return { ok: false, status: 403, error: 'Permission denied to add internal notes.' };
  }

  const supabase = await createSupabaseServerClient();
  const attachmentAssetId = input.attachments?.[0]?.id && isUuid(input.attachments[0].id)
    ? input.attachments[0].id
    : null;

  const { data: msgRow, error } = await supabase
    .from('buildx_support_messages')
    .insert({
      ticket_id: ticketId,
      sender_id: actorUser.id,
      message: input.body.trim(),
      attachment_asset_id: attachmentAssetId,
    })
    .select('*')
    .single();

  if (error || !msgRow) {
    return { ok: false, status: 500, error: error?.message || 'Failed to add ticket message.' };
  }

  if (input.requestMoreInfo) {
    await supabase
      .from('buildx_support_tickets')
      .update({ status: 'waiting_for_student', updated_at: new Date().toISOString() })
      .eq('id', ticketId);
  } else {
    await supabase
      .from('buildx_support_tickets')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', ticketId);
  }

  let emailDelivery: TicketEmailDelivery | null = null;
  if (input.visibility === 'public' && detail.ticket.requesterEmail) {
    emailDelivery = await dispatchTicketEmailSupabase({
      ticket: detail.ticket,
      eventType: 'reply',
      recipientEmail: detail.ticket.requesterEmail,
      recipientName: detail.ticket.requesterName,
      subject: `[${detail.ticket.ticketNumber}] Update on ${detail.ticket.title}`,
      bodyText: input.body.trim(),
      actorUser,
    });
  }

  const refreshed = await getTicketDetailFromSupabase(ticketId, actorUser);
  const message: TicketMessage = {
    id: msgRow.id,
    ticketId: msgRow.ticket_id,
    authorId: msgRow.sender_id,
    authorName: actorUser.name,
    authorRole: actorUser.role === 'super_admin' ? 'Super Admin' : 'Admin',
    visibility: input.visibility,
    messageType: 'reply',
    body: msgRow.message,
    createdAt: msgRow.created_at,
  };

  return {
    ok: true,
    ticket: refreshed?.ticket ?? detail.ticket,
    message,
    emailDelivery,
  };
}

export async function resolveTicketInSupabase(
  ticketId: string,
  input: {
    resolutionType: TicketResolutionType;
    resolutionReason: string;
  },
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return updateTicketStatusInSupabase(
    ticketId,
    'Resolved',
    `${input.resolutionType}: ${input.resolutionReason}`,
    actorUser,
  );
}

export async function closeTicketInSupabase(
  ticketId: string,
  input: {
    resolutionType?: TicketResolutionType;
    resolutionReason: string;
  },
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return updateTicketStatusInSupabase(
    ticketId,
    'Closed',
    input.resolutionType ? `${input.resolutionType}: ${input.resolutionReason}` : input.resolutionReason,
    actorUser,
  );
}

export async function reopenTicketInSupabase(
  ticketId: string,
  input: { reopeningReason: string },
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return updateTicketStatusInSupabase(ticketId, 'Reopened', input.reopeningReason, actorUser);
}

export async function retryTicketEmailDeliveryInSupabase(
  ticketId: string,
  deliveryId: string,
  actorUser: UserAccount,
): Promise<{ ok: true; delivery: TicketEmailDelivery } | { ok: false; status: number; error: string }> {
  void deliveryId;
  const detail = await getTicketDetailFromSupabase(ticketId, actorUser);
  if (!detail) return { ok: false, status: 404, error: 'Ticket not found.' };

  const delivery = await dispatchTicketEmailSupabase({
    ticket: detail.ticket,
    eventType: 'reply',
    recipientEmail: detail.ticket.requesterEmail,
    recipientName: detail.ticket.requesterName,
    subject: `[${detail.ticket.ticketNumber}] ${detail.ticket.title}`,
    bodyText: detail.ticket.description,
    actorUser,
  });

  return { ok: true, delivery };
}

export async function getTicketAttachmentWithPermissionCheckSupabase(
  attachmentId: string,
  user: UserAccount,
): Promise<{ ok: true; attachment: TicketAttachment } | { ok: false; status: number; error: string }> {
  void attachmentId;
  void user;
  return { ok: false, status: 404, error: 'Attachment not found.' };
}
