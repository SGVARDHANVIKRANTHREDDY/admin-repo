import 'server-only';

import crypto from 'node:crypto';
import { dispatchPersonalizedEmailItems } from '@/lib/email-transport';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import { enqueueEmailOutboxRows } from '@/lib/supabase/outbox';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
import { hasSupabaseAdminEnv } from '@/lib/supabase/env';
import type {
  ProjectRequest,
  ProjectRequestMemberResponse,
  ProjectRequestTeamMember,
  UserAccount,
} from '@/types/buildx';
import type { Json } from '@/types/database';

const PROJECT_REQUESTS_KEY = 'project_requests';

async function getDbClient() {
  return hasSupabaseAdminEnv()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
}

async function readProjectRequestsStore(): Promise<ProjectRequest[]> {
  const db = await getDbClient();
  const { data } = await db
    .from('buildx_platform_settings')
    .select('setting_value')
    .eq('setting_key', PROJECT_REQUESTS_KEY)
    .maybeSingle();
  if (!Array.isArray(data?.setting_value)) return [];
  return data.setting_value as unknown as ProjectRequest[];
}

async function writeProjectRequestsStore(
  requests: ProjectRequest[],
  actorId?: string | null,
): Promise<void> {
  const db = await getDbClient();
  const { error } = await db.from('buildx_platform_settings').upsert(
    {
      setting_key: PROJECT_REQUESTS_KEY,
      setting_value: requests as unknown as NonNullable<Json>,
      updated_by: actorId ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' },
  );
  if (error) throw new Error(error.message);
}

export async function listProjectRequestsForViewer(
  viewer: UserAccount,
): Promise<ProjectRequest[]> {
  const all = await readProjectRequestsStore();
  if (
    viewer.role === 'super_admin' ||
    viewer.role === 'admin' ||
    viewer.role === 'principal'
  ) {
    return all;
  }
  if (viewer.role === 'hod') {
    const dept = (viewer.departmentCode ?? '').trim().toUpperCase();
    return dept ? all.filter((r) => r.departmentCode.toUpperCase() === dept) : [];
  }
  if (viewer.role === 'student') {
    const emailLower = viewer.email.trim().toLowerCase();
    return all.filter(
      (r) =>
        r.requesterEmail.trim().toLowerCase() === emailLower ||
        r.teamMembers.some((m) => m.email.trim().toLowerCase() === emailLower),
    );
  }
  return [];
}

export interface CreateProjectRequestInput {
  ideaTitle: string;
  description: string;
  category?: string;
  departmentCode?: string;
  requesterName?: string;
  requesterEmail?: string;
  requesterStudentId?: string;
  teamMembers: Array<{
    studentId?: string;
    rollNumber?: string;
    name?: string;
    email?: string;
    departmentCode?: string;
    roleLabel?: string;
  }>;
}

export async function createProjectRequest(
  input: CreateProjectRequestInput,
  actor: UserAccount,
): Promise<ProjectRequest> {
  const ideaTitle = input.ideaTitle.trim();
  const description = input.description.trim();
  if (ideaTitle.length < 3) {
    throw new Error('Project idea title must be at least 3 characters.');
  }
  if (description.length < 10) {
    throw new Error('Project description / abstract must be at least 10 characters.');
  }
  if (!Array.isArray(input.teamMembers) || input.teamMembers.length === 0) {
    throw new Error('Select at least one requested team member.');
  }

  const db = await getDbClient();
  const [regRes, profRes, deptRes] = await Promise.all([
    db.from('student_registry').select('id, roll_number, college_email, department_id'),
    db.from('profiles').select('id, full_name, roll_number, student_registry_id'),
    db.from('departments').select('id, department_code'),
  ]);

  const deptById = new Map((deptRes.data ?? []).map((d) => [d.id, d.department_code]));
  const regs = regRes.data ?? [];
  const profs = profRes.data ?? [];

  const findStudent = (q: { studentId?: string; rollNumber?: string; email?: string }) => {
    const idTrim = q.studentId?.trim();
    const rollTrim = q.rollNumber?.trim().toLowerCase();
    const emailTrim = q.email?.trim().toLowerCase();

    const prof =
      (idTrim ? profs.find((p) => p.id === idTrim || p.student_registry_id === idTrim) : undefined) ??
      (rollTrim ? profs.find((p) => (p.roll_number ?? '').toLowerCase() === rollTrim) : undefined);

    const reg =
      (idTrim ? regs.find((r) => r.id === idTrim) : undefined) ??
      (prof?.student_registry_id
        ? regs.find((r) => r.id === prof.student_registry_id)
        : undefined) ??
      (rollTrim ? regs.find((r) => r.roll_number.toLowerCase() === rollTrim) : undefined) ??
      (emailTrim ? regs.find((r) => r.college_email.toLowerCase() === emailTrim) : undefined);

    return { prof, reg };
  };

  const isStudentActor = actor.role === 'student';
  const reqEmail = isStudentActor
    ? actor.email
    : (input.requesterEmail?.trim() || actor.email);
  const reqRoll = isStudentActor
    ? (actor.studentId ?? '')
    : (input.requesterStudentId?.trim() || '');
  const matchedReq = findStudent({
    studentId: isStudentActor ? actor.id : undefined,
    rollNumber: reqRoll,
    email: reqEmail,
  });

  const resolvedRequesterName = isStudentActor
    ? actor.name
    : input.requesterName?.trim() || matchedReq.prof?.full_name || reqEmail.split('@')[0] || 'Student';
  const resolvedRequesterEmail =
    (matchedReq.reg?.college_email ?? reqEmail).trim().toLowerCase();
  const resolvedRequesterRoll =
    matchedReq.reg?.roll_number || matchedReq.prof?.roll_number || reqRoll || 'STUDENT';
  const resolvedDept =
    input.departmentCode?.trim().toUpperCase() ||
    (matchedReq.reg?.department_id ? deptById.get(matchedReq.reg.department_id) : undefined) ||
    actor.departmentCode ||
    'CSE';

  const seenEmails = new Set<string>();
  const resolvedMembers: ProjectRequestTeamMember[] = [];
  for (const m of input.teamMembers) {
    const matched = findStudent(m);
    const email = (matched.reg?.college_email ?? m.email ?? '').trim().toLowerCase();
    const rollNumber = (
      matched.reg?.roll_number ??
      matched.prof?.roll_number ??
      m.rollNumber ??
      ''
    )
      .trim()
      .toUpperCase();
    const name = (
      matched.prof?.full_name ??
      m.name ??
      (email ? email.split('@')[0] : rollNumber)
    ).trim();
    const departmentCode = (
      (matched.reg?.department_id ? deptById.get(matched.reg.department_id) : undefined) ??
      m.departmentCode ??
      resolvedDept
    ).toUpperCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error(`Invalid or missing email for requested team member "${name || rollNumber}".`);
    }
    if (seenEmails.has(email)) continue;
    seenEmails.add(email);

    resolvedMembers.push({
      id: crypto.randomUUID(),
      studentId: matched.prof?.id ?? matched.reg?.id ?? m.studentId,
      rollNumber: rollNumber || 'STUDENT',
      name,
      email,
      departmentCode,
      roleLabel: m.roleLabel?.trim() || 'Team Member',
      responseStatus: 'Pending',
    });
  }

  if (resolvedMembers.length === 0) {
    throw new Error('At least one valid team member is required.');
  }

  const existing = await readProjectRequestsStore();
  const now = new Date().toISOString();
  const request: ProjectRequest = {
    id: crypto.randomUUID(),
    requestCode: `REQ-${new Date().getFullYear()}-${String(1001 + existing.length)}`,
    ideaTitle,
    description,
    category: input.category?.trim() || 'Engineering',
    departmentCode: resolvedDept,
    requesterId: matchedReq.prof?.id ?? (isStudentActor ? actor.id : undefined),
    requesterName: resolvedRequesterName,
    requesterEmail: resolvedRequesterEmail,
    requesterStudentId: resolvedRequesterRoll,
    teamMembers: resolvedMembers,
    adminStatus: 'Pending',
    createdAt: now,
    updatedAt: now,
  };

  await writeProjectRequestsStore([request, ...existing], actor.id);

  await db.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Submitted',
    entity_table: 'buildx_platform_settings',
    entity_id: request.id,
    metadata: {
      summary: `Submitted project request "${request.ideaTitle}" (${request.requestCode}) with ${resolvedMembers.length} team member(s).`,
    },
  });

  return request;
}

export async function decideProjectRequest(
  requestId: string,
  decision: 'Approved' | 'Rejected',
  actor: UserAccount,
  options?: { note?: string; originBaseUrl?: string },
): Promise<ProjectRequest> {
  if (!['super_admin', 'admin', 'principal', 'hod'].includes(actor.role)) {
    throw new Error('Permission denied.');
  }

  const all = await readProjectRequestsStore();
  const idx = all.findIndex((r) => r.id === requestId);
  if (idx < 0) throw new Error('Project request not found.');

  const current = all[idx]!;
  if (
    actor.role === 'hod' &&
    actor.departmentCode &&
    current.departmentCode !== actor.departmentCode
  ) {
    throw new Error('HOD accounts can only review requests in their assigned department.');
  }

  const now = new Date().toISOString();
  const note = options?.note?.trim() || undefined;
  if (decision === 'Rejected' && !note) {
    throw new Error('Please enter a reason for rejecting this project request.');
  }

  const baseOrigin = (options?.originBaseUrl || '').replace(/\/$/, '');
  const state = await loadSupabaseBuildXState(actor);
  const db = await getDbClient();

  let updatedMembers = current.teamMembers;
  if (decision === 'Approved') {
    updatedMembers = current.teamMembers.map((m) => ({
      ...m,
      inviteToken: m.inviteToken || crypto.randomBytes(18).toString('hex'),
      emailSentAt: now,
    }));

    const dispatches = updatedMembers.map((m) => {
      const respondUrl = baseOrigin
        ? `${baseOrigin}/project-requests/respond/${m.inviteToken}`
        : `/project-requests/respond/${m.inviteToken}`;
      return {
        recipientName: m.name,
        recipientEmail: m.email,
        subject: `[BuildX Project Team Request] Join "${current.ideaTitle}" (${current.requestCode})`,
        text: [
          `Hello ${m.name},`,
          '',
          `${current.requesterName} (${current.requesterStudentId}) has requested you to join their project team, and the BuildX Admin has approved this request.`,
          '',
          `Project Idea: ${current.ideaTitle}`,
          `Category / Dept: ${current.category} · ${current.departmentCode}`,
          `Description / Abstract:`,
          current.description,
          note ? `\nAdmin Note: ${note}` : '',
          '',
          `Please review the project details and Approve or Reject this team invitation here:`,
          respondUrl,
        ]
          .filter(Boolean)
          .join('\n'),
      };
    });

    const relayResult = await dispatchPersonalizedEmailItems(dispatches, state.settings.email);
    await enqueueEmailOutboxRows(
      db,
      dispatches.map((d, i) => ({
        toEmail: d.recipientEmail,
        subject: d.subject,
        textBody: d.text,
        status: relayResult.outcomes[i]?.status === 'Sent' ? 'sent' : 'queued',
        sentAt: relayResult.outcomes[i]?.status === 'Sent' ? now : null,
        createdBy: actor.id,
        payload: { project_request_id: current.id, request_code: current.requestCode },
      })),
    );

    const uuidRecipients = updatedMembers
      .map((m) => m.studentId)
      .filter((id): id is string => Boolean(id && /^[0-9a-f-]{36}$/i.test(id)));

    if (uuidRecipients.length > 0) {
      const { data: validProfs } = await db
        .from('profiles')
        .select('id')
        .in('id', uuidRecipients);
      const profIds = (validProfs ?? []).map((p) => p.id);
      if (profIds.length > 0) {
        await db.from('buildx_notifications').insert(
          profIds.map((pid) => ({
            recipient_id: pid,
            title: `Team Request Approved: ${current.ideaTitle}`,
            message: `${current.requesterName} invited you to join "${current.ideaTitle}" (${current.requestCode}). Check your email to approve or reject.`,
            notification_type: 'project_request',
            is_read: false,
          })),
        );
      }
    }
  } else {
    const rejText = [
      `Hello ${current.requesterName},`,
      '',
      `Your project request "${current.ideaTitle}" (${current.requestCode}) was rejected by ${actor.name}.`,
      `Reason: ${note}`,
    ].join('\n');
    const relayResult = await dispatchPersonalizedEmailItems(
      [
        {
          recipientName: current.requesterName,
          recipientEmail: current.requesterEmail,
          subject: `[BuildX Project Request Rejected] ${current.ideaTitle} (${current.requestCode})`,
          text: rejText,
        },
      ],
      state.settings.email,
    );
    await enqueueEmailOutboxRows(db, [
      {
        toEmail: current.requesterEmail,
        subject: `[BuildX Project Request Rejected] ${current.ideaTitle} (${current.requestCode})`,
        textBody: rejText,
        status: relayResult.outcomes[0]?.status === 'Sent' ? 'sent' : 'queued',
        sentAt: relayResult.outcomes[0]?.status === 'Sent' ? now : null,
        createdBy: actor.id,
        payload: { project_request_id: current.id, status: 'Rejected' },
      },
    ]);
  }

  const updated: ProjectRequest = {
    ...current,
    teamMembers: updatedMembers,
    adminStatus: decision,
    adminDecisionById: actor.id,
    adminDecisionByName: actor.name,
    adminDecisionAt: now,
    adminNote: note,
    updatedAt: now,
  };

  const next = [...all];
  next[idx] = updated;
  await writeProjectRequestsStore(next, actor.id);

  await db.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: decision === 'Approved' ? 'Approved' : 'Rejected',
    entity_table: 'buildx_platform_settings',
    entity_id: current.id,
    metadata: {
      summary: `${decision} project request "${current.ideaTitle}" (${current.requestCode})${decision === 'Approved' ? ` and emailed ${updatedMembers.length} team member(s)` : ''}.`,
    },
  });

  return updated;
}

export async function lookupProjectRequestByToken(token: string): Promise<{
  valid: boolean;
  reason?: string;
  request?: Omit<ProjectRequest, 'teamMembers'> & {
    teamMembers: Array<Omit<ProjectRequestTeamMember, 'inviteToken'>>;
  };
  member?: Omit<ProjectRequestTeamMember, 'inviteToken'>;
}> {
  const clean = token.trim();
  if (!clean) return { valid: false, reason: 'Invalid invitation token.' };

  const all = await readProjectRequestsStore();
  for (const req of all) {
    const member = req.teamMembers.find((m) => m.inviteToken === clean);
    if (member) {
      if (req.adminStatus !== 'Approved') {
        return { valid: false, reason: 'This project request has not been approved by an administrator.' };
      }
      const { inviteToken: _t, ...safeMember } = member;
      void _t;
      return {
        valid: true,
        request: {
          ...req,
          teamMembers: req.teamMembers.map(({ inviteToken: _mt, ...rest }) => {
            void _mt;
            return rest;
          }),
        },
        member: safeMember,
      };
    }
  }
  return { valid: false, reason: 'This project team invitation link is invalid or expired.' };
}

export async function respondToProjectRequestToken(
  token: string,
  decision: Exclude<ProjectRequestMemberResponse, 'Pending'>,
  note?: string,
): Promise<{
  request: ProjectRequest;
  member: ProjectRequestTeamMember;
}> {
  const clean = token.trim();
  if (!clean) throw new Error('Invitation token is required.');

  const all = await readProjectRequestsStore();
  const reqIdx = all.findIndex((r) => r.teamMembers.some((m) => m.inviteToken === clean));
  if (reqIdx < 0) throw new Error('Invitation token not found.');

  const current = all[reqIdx]!;
  if (current.adminStatus !== 'Approved') {
    throw new Error('This project request is not approved yet.');
  }

  const memIdx = current.teamMembers.findIndex((m) => m.inviteToken === clean);
  const member = current.teamMembers[memIdx]!;
  const now = new Date().toISOString();
  const cleanNote = note?.trim() || undefined;

  const updatedMember: ProjectRequestTeamMember = {
    ...member,
    responseStatus: decision,
    respondedAt: now,
    responseNote: cleanNote,
  };
  const nextMembers = [...current.teamMembers];
  nextMembers[memIdx] = updatedMember;

  const updatedRequest: ProjectRequest = {
    ...current,
    teamMembers: nextMembers,
    updatedAt: now,
  };

  const nextAll = [...all];
  nextAll[reqIdx] = updatedRequest;
  await writeProjectRequestsStore(nextAll, null);

  const db = await getDbClient();
  const statusVerb = decision === 'Approved' ? 'approved joining' : 'rejected joining';
  const summary = `Team member ${member.name} (${member.rollNumber}) ${statusVerb} project "${current.ideaTitle}" (${current.requestCode}).`;

  let validProfileId: string | null = null;
  if (member.studentId && /^[0-9a-f-]{36}$/i.test(member.studentId)) {
    const { data: prof } = await db
      .from('profiles')
      .select('id')
      .eq('id', member.studentId)
      .maybeSingle();
    validProfileId = prof?.id ?? null;
  }

  await db.from('buildx_audit_logs').insert({
    actor_id: validProfileId,
    action: decision === 'Approved' ? 'Approved' : 'Rejected',
    entity_table: 'buildx_platform_settings',
    entity_id: current.id,
    metadata: { summary },
  });

  if (current.requesterId && /^[0-9a-f-]{36}$/i.test(current.requesterId)) {
    await db.from('buildx_notifications').insert({
      recipient_id: current.requesterId,
      title: `Team Member ${decision}: ${current.ideaTitle}`,
      message: `${member.name} (${member.rollNumber}) ${decision.toLowerCase()} your team invitation.${cleanNote ? ` Note: ${cleanNote}` : ''}`,
      notification_type: 'project_request_response',
      is_read: false,
    });
  }

  return { request: updatedRequest, member: updatedMember };
}
