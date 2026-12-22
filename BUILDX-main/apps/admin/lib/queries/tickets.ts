import 'server-only';

import {
  canViewTicket,
  computeTicketPermissionsForUser,
} from '@/lib/permissions';
import { canViewSupportTicketContactNumber } from '@/lib/privacy';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  AuditActorRole,
  TicketActivity,
  TicketCategory,
  TicketDetailBundle,
  TicketMessage,
  TicketPriority,
  TicketRecord,
  TicketStatus,
  TicketType,
  UserAccount,
} from '@/types/buildx';

function sanitizeTicketRowForList(ticket: TicketRecord, user: UserAccount): TicketRecord {
  if (canViewSupportTicketContactNumber(user, ticket)) {
    return ticket;
  }
  return { ...ticket, contactInfo: undefined };
}

function mapDbTicketPriority(priority: string | null | undefined): TicketPriority {
  switch ((priority ?? '').toLowerCase()) {
    case 'low':
      return 'Low';
    case 'high':
      return 'High';
    case 'urgent':
      return 'Urgent';
    default:
      return 'Normal';
  }
}

function mapDbTicketStatus(status: string | null | undefined): TicketStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'assigned':
      return 'Assigned';
    case 'in_progress':
    case 'in progress':
      return 'In Progress';
    case 'waiting_for_student':
    case 'waiting for student':
      return 'Waiting for Student';
    case 'resolved':
      return 'Resolved';
    case 'closed':
      return 'Closed';
    case 'reopened':
      return 'Reopened';
    default:
      return 'New';
  }
}

function mapDbTicketCategory(category: string | null | undefined): TicketCategory {
  const normalized = (category ?? '').trim();
  const validCategories: TicketCategory[] = [
    'Project Submission',
    'Project Revision',
    'Login Problems',
    'Registration Problems',
    'Project Upload Failures',
    'File Upload Errors',
    'Website Errors',
    'Technical Problems',
    'Profile Problems',
    'Incorrect Project Information',
    'Approval Questions',
    'Team Member Addition',
    'Team Member Removal',
    'Team Information Change',
    'Team Corrections',
    'Team Assistance',
  ];
  const exact = validCategories.find((c) => c.toLowerCase() === normalized.toLowerCase());
  return exact ?? 'Other';
}

function inferTicketType(category: TicketCategory): TicketType {
  if (category === 'Project Submission' || category === 'Project Revision' || category === 'Incorrect Project Information' || category === 'Approval Questions') {
    return 'Project Review';
  }
  if (category.startsWith('Team ')) {
    return 'Team Request';
  }
  return 'Student Support';
}

function mapRoleToActorLabel(role: string | null | undefined): AuditActorRole {
  switch ((role ?? '').toLowerCase()) {
    case 'super_admin':
      return 'Super Admin';
    case 'admin':
    case 'buildx_admin':
      return 'Admin';
    case 'principal':
      return 'Principal';
    case 'hod':
      return 'HOD';
    case 'organization_lead':
    case 'club_lead':
      return 'Organization Lead';
    case 'domain_lead':
      return 'Domain Lead';
    default:
      return 'Student';
  }
}

export const TICKET_EXTENSIONS_KEY = 'ticket_extensions';

export interface TicketExtensionMeta {
  ticketType?: TicketType;
  source?: TicketRecord['source'];
  requesterName?: string;
  requesterEmail?: string;
  requesterRole?: TicketRecord['requesterRole'];
  studentId?: string;
  departmentCode?: string;
  contactInfo?: string;
  projectId?: string;
  teamDetails?: TicketRecord['teamDetails'];
}

export async function readTicketExtensions(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<Record<string, TicketExtensionMeta>> {
  const { data } = await supabase
    .from('buildx_platform_settings')
    .select('setting_value')
    .eq('setting_key', TICKET_EXTENSIONS_KEY)
    .maybeSingle();
  return data?.setting_value && typeof data.setting_value === 'object' && !Array.isArray(data.setting_value)
    ? (data.setting_value as Record<string, TicketExtensionMeta>)
    : {};
}

interface TicketLookupMaps {
  profileById: Map<
    string,
    {
      id: string;
      full_name: string | null;
      roll_number: string | null;
      phone_number: string | null;
      student_registry_id: string | null;
    }
  >;
  regById: Map<string, { id: string; college_email: string; department_id: string | null }>;
  deptById: Map<string, string>;
  roleByUserId: Map<string, string>;
  extByTicketId?: Record<string, TicketExtensionMeta>;
}

function mapSupportTicketRow(
  row: {
    id: string;
    ticket_number: string;
    subject: string;
    description: string;
    category: string | null;
    priority: string;
    status: string;
    submitted_by: string;
    assigned_to: string | null;
    created_at: string;
    updated_at: string;
  },
  maps: TicketLookupMaps,
): TicketRecord {
  const requester = maps.profileById.get(row.submitted_by);
  const requesterReg = requester?.student_registry_id
    ? maps.regById.get(requester.student_registry_id)
    : undefined;
  const assignee = row.assigned_to ? maps.profileById.get(row.assigned_to) : undefined;
  const assigneeReg = assignee?.student_registry_id
    ? maps.regById.get(assignee.student_registry_id)
    : undefined;
  const category = mapDbTicketCategory(row.category);
  const ext = maps.extByTicketId?.[row.id];

  return {
    id: row.id,
    ticketNumber: row.ticket_number,
    title: row.subject,
    description: row.description,
    category,
    ticketType: ext?.ticketType ?? inferTicketType(category),
    source: ext?.source ?? 'Student Portal',
    status: mapDbTicketStatus(row.status),
    priority: mapDbTicketPriority(row.priority),
    requesterId: row.submitted_by,
    requesterName: ext?.requesterName || requester?.full_name || 'BuildX User',
    requesterEmail:
      ext?.requesterEmail ||
      requesterReg?.college_email ||
      `${(requester?.roll_number || row.submitted_by).toLowerCase()}@svce.ac.in`,
    requesterRole: ext?.requesterRole ?? mapRoleToActorLabel(maps.roleByUserId.get(row.submitted_by)),
    studentId: ext?.studentId || requester?.roll_number || undefined,
    departmentCode:
      ext?.departmentCode ||
      (requesterReg?.department_id && maps.deptById.get(requesterReg.department_id)) ||
      undefined,
    contactInfo: ext?.contactInfo || requester?.phone_number || undefined,
    projectId: ext?.projectId,
    teamDetails: ext?.teamDetails,
    projectRevisionCount: 0,
    assignedAdminId: row.assigned_to ?? undefined,
    assignedAdminName: assignee?.full_name ?? undefined,
    assignedAdminEmail: assigneeReg?.college_email ?? undefined,
    escalated: mapDbTicketPriority(row.priority) === 'Urgent',
    createdById: row.submitted_by,
    createdByName: requester?.full_name ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listTicketsFromSupabase(user: UserAccount): Promise<TicketRecord[]> {
  const supabase = await createSupabaseServerClient();
  const [ticketsRes, profilesRes, regRes, deptsRes, rolesRes, extByTicketId] = await Promise.all([
    supabase
      .from('buildx_support_tickets')
      .select('*')
      .order('updated_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name, roll_number, phone_number, student_registry_id'),
    supabase.from('student_registry').select('id, college_email, department_id'),
    supabase.from('departments').select('id, department_code'),
    supabase.from('user_roles').select('user_id, role'),
    readTicketExtensions(supabase),
  ]);

  const maps: TicketLookupMaps = {
    profileById: new Map((profilesRes.data ?? []).map((p) => [p.id, p])),
    regById: new Map((regRes.data ?? []).map((r) => [r.id, r])),
    deptById: new Map((deptsRes.data ?? []).map((d) => [d.id, d.department_code])),
    roleByUserId: new Map((rolesRes.data ?? []).map((r) => [r.user_id, r.role])),
    extByTicketId,
  };

  return (ticketsRes.data ?? [])
    .map((row) => mapSupportTicketRow(row, maps))
    .filter((ticket) => canViewTicket(user, ticket))
    .map((ticket) => sanitizeTicketRowForList(ticket, user));
}

export async function getTicketDetailFromSupabase(
  ticketId: string,
  user: UserAccount,
): Promise<TicketDetailBundle | null> {
  const supabase = await createSupabaseServerClient();

  const [ticketRes, msgsRes, auditRes, profilesRes, regRes, deptsRes, rolesRes, extByTicketId] =
    await Promise.all([
      supabase.from('buildx_support_tickets').select('*').eq('id', ticketId).maybeSingle(),
      supabase
        .from('buildx_support_messages')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at'),
      supabase
        .from('buildx_audit_logs')
        .select('*')
        .eq('entity_table', 'buildx_support_tickets')
        .eq('entity_id', ticketId)
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, roll_number, phone_number, student_registry_id'),
      supabase.from('student_registry').select('id, college_email, department_id'),
      supabase.from('departments').select('id, department_code'),
      supabase.from('user_roles').select('user_id, role'),
      readTicketExtensions(supabase),
    ]);

  if (!ticketRes.data) return null;

  const maps: TicketLookupMaps = {
    profileById: new Map((profilesRes.data ?? []).map((p) => [p.id, p])),
    regById: new Map((regRes.data ?? []).map((r) => [r.id, r])),
    deptById: new Map((deptsRes.data ?? []).map((d) => [d.id, d.department_code])),
    roleByUserId: new Map((rolesRes.data ?? []).map((r) => [r.user_id, r.role])),
    extByTicketId,
  };

  const ticket = mapSupportTicketRow(ticketRes.data, maps);
  if (!canViewTicket(user, ticket)) return null;

  const messages: TicketMessage[] = (msgsRes.data ?? []).map((m) => {
    const sender = maps.profileById.get(m.sender_id);
    return {
      id: m.id,
      ticketId: m.ticket_id,
      authorId: m.sender_id,
      authorName: sender?.full_name || 'BuildX User',
      authorRole: mapRoleToActorLabel(maps.roleByUserId.get(m.sender_id)),
      visibility: 'public',
      messageType: 'reply',
      body: m.message,
      createdAt: m.created_at,
    };
  });

  const activities: TicketActivity[] = (auditRes.data ?? []).map((a) => {
    const actor = a.actor_id ? maps.profileById.get(a.actor_id) : undefined;
    const metadata =
      a.metadata && typeof a.metadata === 'object' ? (a.metadata as Record<string, unknown>) : {};
    return {
      id: a.id,
      ticketId,
      actorId: a.actor_id ?? undefined,
      actorName: actor?.full_name || 'BuildX Admin',
      actorRole: mapRoleToActorLabel(a.actor_id ? maps.roleByUserId.get(a.actor_id) : undefined),
      action: a.action,
      previousValue: typeof metadata.previousValue === 'string' ? metadata.previousValue : undefined,
      newValue: typeof metadata.newValue === 'string' ? metadata.newValue : undefined,
      reasonOrNote: typeof metadata.reasonOrNote === 'string' ? metadata.reasonOrNote : undefined,
      createdAt: a.created_at,
    };
  });

  return {
    ticket: sanitizeTicketRowForList(ticket, user),
    messages,
    attachments: [],
    activities,
    assignmentHistory: [],
    emailDeliveries: [],
    permissions: computeTicketPermissionsForUser(user, ticket),
  };
}
