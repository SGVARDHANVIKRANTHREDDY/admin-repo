import 'server-only';

import {
  addTicketMessageInSupabase,
  assignTicketInSupabase,
  bulkAssignTicketsInSupabase,
  closeTicketInSupabase,
  createTicketInSupabase,
  getAllRawTicketsSupabase,
  getRawTicketByIdSupabase,
  getTicketAttachmentWithPermissionCheckSupabase,
  getTicketDetailBundleForUserSupabase,
  getTicketSummaryStatsForUserSupabase,
  listTicketsForUserSupabase,
  reopenTicketInSupabase,
  resolveTicketInSupabase,
  retryTicketEmailDeliveryInSupabase,
  updateTicketPriorityInSupabase,
  updateTicketStatusInSupabase,
  escalateTicketInSupabase,
} from '@/lib/actions/supabase-tickets';
import type { TicketFilterCriteria } from '@/lib/tickets-helpers';
import type {
  TeamRequestType,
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

export async function getRawTicketById(ticketId: string): Promise<TicketRecord | null> {
  return getRawTicketByIdSupabase(ticketId);
}

export async function getAllRawTickets(): Promise<TicketRecord[]> {
  return getAllRawTicketsSupabase();
}

export async function listTicketsForUser(
  user: UserAccount,
  criteria: TicketFilterCriteria = {},
): Promise<{
  tickets: TicketRecord[];
  stats: TicketSummaryStats;
  visibleTotal: number;
}> {
  return listTicketsForUserSupabase(user, criteria);
}

export async function getTicketSummaryStatsForUser(
  user: UserAccount,
): Promise<TicketSummaryStats> {
  return getTicketSummaryStatsForUserSupabase(user);
}

export async function getTicketDetailBundleForUser(
  ticketId: string,
  user: UserAccount,
): Promise<{ status: 200; bundle: TicketDetailBundle } | { status: 403 | 404; error: string }> {
  return getTicketDetailBundleForUserSupabase(ticketId, user);
}

export async function createTicketOnServer(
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
  return createTicketInSupabase(input, actorUser);
}

export async function assignTicketOnServer(
  ticketId: string,
  assigneeId: string,
  actorUser: UserAccount,
  note?: string,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return assignTicketInSupabase(ticketId, assigneeId, note, actorUser);
}

export async function bulkAssignTicketsOnServer(
  ticketIds: string[],
  assigneeId: string,
  actorUser: UserAccount,
  note?: string,
): Promise<{ ok: true; updatedCount: number } | { ok: false; status: number; error: string }> {
  return bulkAssignTicketsInSupabase(ticketIds, assigneeId, note, actorUser);
}

export async function updateTicketPriorityOnServer(
  ticketId: string,
  priority: TicketPriority,
  actorUser: UserAccount,
  note?: string,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return updateTicketPriorityInSupabase(ticketId, priority, actorUser, note);
}

export async function updateTicketStatusOnServer(
  ticketId: string,
  newStatus: TicketStatus,
  actorUser: UserAccount,
  note?: string,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return updateTicketStatusInSupabase(ticketId, newStatus, note, actorUser);
}

export async function escalateTicketOnServer(
  ticketId: string,
  actorUser: UserAccount,
  reason: string,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return escalateTicketInSupabase(ticketId, reason, actorUser);
}

export async function addTicketMessageOnServer(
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
  return addTicketMessageInSupabase(
    ticketId,
    {
      body: input.body,
      visibility: input.visibility,
      requestMoreInfo: input.requestMoreInfo,
      attachments: input.attachments,
      simulateEmailFailure: input.simulateEmailFailure,
    },
    actorUser,
  );
}

export async function resolveTicketOnServer(
  ticketId: string,
  input: {
    resolutionType: TicketResolutionType;
    resolutionReason: string;
  },
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return resolveTicketInSupabase(ticketId, input, actorUser);
}

export async function closeTicketOnServer(
  ticketId: string,
  input: {
    resolutionType?: TicketResolutionType;
    resolutionReason: string;
  },
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return closeTicketInSupabase(ticketId, input, actorUser);
}

export async function reopenTicketOnServer(
  ticketId: string,
  input: { reopeningReason: string },
  actorUser: UserAccount,
): Promise<{ ok: true; ticket: TicketRecord } | { ok: false; status: number; error: string }> {
  return reopenTicketInSupabase(ticketId, input, actorUser);
}

export async function retryTicketEmailDeliveryOnServer(
  ticketId: string,
  deliveryId: string,
  actorUser: UserAccount,
): Promise<
  { ok: true; delivery: TicketEmailDelivery } | { ok: false; status: number; error: string }
> {
  return retryTicketEmailDeliveryInSupabase(ticketId, deliveryId, actorUser);
}

export async function getTicketAttachmentWithPermissionCheck(
  attachmentId: string,
  user: UserAccount,
): Promise<
  { ok: true; attachment: TicketAttachment } | { ok: false; status: number; error: string }
> {
  return getTicketAttachmentWithPermissionCheckSupabase(attachmentId, user);
}

export type { TeamRequestType };
