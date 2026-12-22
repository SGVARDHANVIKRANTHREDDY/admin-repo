import type { SupabaseClient } from '@supabase/supabase-js';
import 'server-only';

import crypto from 'node:crypto';
import {
  buildMailSnippet,
  buildProjectDecisionEmail,
  buildRoleFormattedDispatches,
  getProjectAssociatedRecipients,
} from '@/lib/analytics';
import { loadAttachmentPayloadsForRelay } from '@/lib/email-attachments';
import { dispatchEmailsThroughRelay } from '@/lib/email-transport';
import { roleIdToAuditRole } from '@/lib/permissions';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import {
  findSupabaseAuthUserByEmail,
  requestSupabasePasswordResetEmail,
  resolveSupabaseSession,
} from '@/lib/supabase/auth';
import { hasSupabaseAdminEnv } from '@/lib/supabase/env';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
import { enqueueEmailOutboxRows } from '@/lib/supabase/outbox';
import type { Database, Json } from '@/types/database';
import type {
  AccountStatus,
  AuditActionType,
  AuditActorRole,
  BuildXState,
  Department,
  EmailAttachmentMeta,
  EmailTemplate,
  EmailTemplateCategory,
  MailMessage,
  MailRecipientRef,
  PlatformSettings,
  Principal,
  ProjectStatus,
  ProjectSubmission,
  Student,
  TicketRecord,
  UserAccount,
} from '@/types/buildx';

function nowStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function isUuid(value: string | undefined | null): boolean {
  return Boolean(
    value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim()),
  );
}

function toDbProjectStatus(status: ProjectStatus): string {
  switch (status) {
    case 'Under Review':
      return 'under_review';
    case 'Revision Required':
      return 'changes_requested';
    case 'Approved':
      return 'approved';
    case 'Rejected':
      return 'rejected';
    default:
      return 'pending';
  }
}

async function resolveActor(): Promise<{
  user: UserAccount | null;
  actor: string;
  actorRole: AuditActorRole;
}> {
  const session = await resolveSupabaseSession();
  const user = session.user;
  if (!user) {
    return { user: null, actor: 'System Admin', actorRole: 'Super Admin' };
  }
  return { user, actor: user.name, actorRole: roleIdToAuditRole(user.role) };
}

async function insertAuditAndNotification(input: {
  actorId?: string | null;
  action: AuditActionType | string;
  summary: string;
  entityTable?: string;
  entityId?: string | null;
  departmentCode?: string;
  previousStatus?: string;
  newStatus?: string;
  reasonOrNote?: string;
  recipientsNotified?: number;
  notification?: { title: string; description: string; targetRoute: string };
}): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const ops: PromiseLike<unknown>[] = [
    supabase.from('buildx_audit_logs').insert({
      actor_id: isUuid(input.actorId) ? input.actorId! : null,
      action: input.action,
      entity_table: input.entityTable ?? 'buildx_platform',
      entity_id: isUuid(input.entityId) ? input.entityId! : null,
      metadata: {
        summary: input.summary,
        departmentCode: input.departmentCode,
        previousStatus: input.previousStatus,
        newStatus: input.newStatus,
        reasonOrNote: input.reasonOrNote,
        recipientsNotified: input.recipientsNotified,
      },
    }),
  ];

  if (input.notification && isUuid(input.actorId)) {
    ops.push(
      supabase.from('buildx_notifications').insert({
        recipient_id: input.actorId!,
        notification_type: 'admin_event',
        title: input.notification.title,
        message: input.notification.description,
        related_table: input.entityTable ?? null,
        related_record_id: isUuid(input.entityId) ? input.entityId! : null,
        is_read: false,
      }),
    );
  }

  await Promise.all(ops);
}

async function readJsonSetting<T>(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  key: string,
  fallback: T,
): Promise<T> {
  const { data } = await supabase
    .from('buildx_platform_settings')
    .select('setting_value')
    .eq('setting_key', key)
    .maybeSingle();
  return (data?.setting_value as unknown as T) ?? fallback;
}

async function writeJsonSetting<T>(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  key: string,
  value: T,
  updatedBy?: string | null,
): Promise<void> {
  const { error } = await supabase.from('buildx_platform_settings').upsert(
    {
      setting_key: key,
      setting_value: value as unknown as NonNullable<Json>,
      updated_by: isUuid(updatedBy) ? updatedBy! : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' },
  );
  if (error) throw new Error(error.message);
}

export async function createStudentInSupabaseAction(
  input: Omit<Student, 'id' | 'joinedDate' | 'projectsCount'>,
): Promise<{ state: BuildXState; student: Student }> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const today = new Date().toISOString().slice(0, 10);
  const rollNumber = input.studentId.trim().toUpperCase();
  const collegeEmail = input.email.trim().toLowerCase();

  const { data: dept } = await supabase
    .from('departments')
    .select('id')
    .ilike('department_code', input.departmentCode.trim())
    .maybeSingle();

  const { data: createdReg, error } = await supabase
    .from('student_registry')
    .insert({
      roll_number: rollNumber,
      college_email: collegeEmail,
      department_id: dept?.id ?? null,
      academic_year: `Year ${input.year}`,
      is_active: input.status === 'Active',
    })
    .select('id, created_at')
    .single();

  if (error || !createdReg) {
    throw new Error(error?.message || 'Failed to add student to student_registry.');
  }

  const studentMeta = await readJsonSetting<
    Record<string, { name?: string; phone?: string; gpa?: string; status?: AccountStatus }>
  >(supabase, 'student_directory_meta', {});
  studentMeta[createdReg.id] = {
    name: input.name.trim(),
    phone: input.phone?.trim() || undefined,
    gpa: input.gpa?.trim() || undefined,
    status: input.status,
  };
  await writeJsonSetting(supabase, 'student_directory_meta', studentMeta, actorCtx.user?.id);

  const newStudent: Student = {
    ...input,
    id: createdReg.id,
    studentId: rollNumber,
    email: collegeEmail,
    joinedDate: createdReg.created_at.slice(0, 10) || today,
    projectsCount: 0,
  };

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Account Updated',
    summary: `Added student registry entry for ${newStudent.name} (${newStudent.studentId})`,
    entityTable: 'student_registry',
    entityId: createdReg.id,
    departmentCode: newStudent.departmentCode,
  });

  const state = await loadSupabaseBuildXState(actorCtx.user);
  return { state, student: newStudent };
}

export async function updateStudentInSupabaseAction(
  id: string,
  patch: Partial<Student>,
): Promise<BuildXState | null> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, student_registry_id, roll_number')
    .eq('id', id)
    .maybeSingle();

  const regId = profile?.student_registry_id ?? id;
  const { data: regRow } = await supabase
    .from('student_registry')
    .select('id, roll_number')
    .eq('id', regId)
    .maybeSingle();

  if (!profile && !regRow) return null;

  if (profile) {
    const profilePatch: Database['public']['Tables']['profiles']['Update'] = {
      updated_at: new Date().toISOString(),
    };
    if (patch.name !== undefined) profilePatch.full_name = patch.name.trim();
    if (patch.studentId !== undefined) profilePatch.roll_number = patch.studentId.trim().toUpperCase();
    if (patch.phone !== undefined) profilePatch.phone_number = patch.phone || null;
    await supabase.from('profiles').update(profilePatch).eq('id', profile.id);
  }

  if (regRow) {
    const regPatch: Database['public']['Tables']['student_registry']['Update'] = {};
    if (patch.studentId !== undefined) regPatch.roll_number = patch.studentId.trim().toUpperCase();
    if (patch.email !== undefined) regPatch.college_email = patch.email.trim().toLowerCase();
    if (patch.year !== undefined) regPatch.academic_year = `Year ${patch.year}`;
    if (patch.status !== undefined) regPatch.is_active = patch.status === 'Active';
    if (patch.departmentCode !== undefined) {
      const { data: dept } = await supabase
        .from('departments')
        .select('id')
        .ilike('department_code', patch.departmentCode.trim())
        .maybeSingle();
      if (dept?.id) regPatch.department_id = dept.id;
    }
    if (Object.keys(regPatch).length > 0) {
      await supabase.from('student_registry').update(regPatch).eq('id', regRow.id);
    }

    const studentMeta = await readJsonSetting<
      Record<string, { name?: string; phone?: string; gpa?: string; status?: AccountStatus }>
    >(supabase, 'student_directory_meta', {});
    const existingMeta = studentMeta[regRow.id] ?? {};
    studentMeta[regRow.id] = {
      ...existingMeta,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
      ...(patch.gpa !== undefined ? { gpa: patch.gpa } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
    };
    await writeJsonSetting(supabase, 'student_directory_meta', studentMeta, actorCtx.user?.id);
  }

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Account Updated',
    summary: `Updated student record ${patch.name ?? regRow?.roll_number ?? id}`,
    entityTable: 'student_registry',
    entityId: regRow?.id ?? profile?.id,
  });

  return loadSupabaseBuildXState(actorCtx.user);
}

export async function bulkMutateStudentsInSupabaseAction(
  ids: string[],
  operation: { type: 'status'; status: AccountStatus } | { type: 'delete' },
): Promise<BuildXState> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();

  const { data: profs } = await supabase
    .from('profiles')
    .select('id, student_registry_id')
    .in('id', ids);

  const regIds = Array.from(
    new Set(
      ids.map((id) => profs?.find((p) => p.id === id)?.student_registry_id ?? id).filter(isUuid),
    ),
  );

  if (regIds.length > 0) {
    const studentMeta = await readJsonSetting<
      Record<string, { name?: string; phone?: string; gpa?: string; status?: AccountStatus }>
    >(supabase, 'student_directory_meta', {});

    if (operation.type === 'status') {
      const { error } = await supabase
        .from('student_registry')
        .update({ is_active: operation.status === 'Active' })
        .in('id', regIds);
      if (error) throw new Error(error.message);
      for (const rid of regIds) {
        studentMeta[rid] = { ...(studentMeta[rid] ?? {}), status: operation.status };
      }
      await writeJsonSetting(supabase, 'student_directory_meta', studentMeta, actorCtx.user?.id);
    } else {
      const { error } = await supabase.from('student_registry').delete().in('id', regIds);
      if (error) throw new Error(error.message);
      for (const rid of regIds) {
        delete studentMeta[rid];
      }
      await writeJsonSetting(supabase, 'student_directory_meta', studentMeta, actorCtx.user?.id);
    }
  }

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Account Updated',
    summary:
      operation.type === 'status'
        ? `Updated ${ids.length} student(s) status to ${operation.status}`
        : `Deleted ${ids.length} student registry entries`,
  });

  return loadSupabaseBuildXState(actorCtx.user);
}

export async function createDepartmentInSupabaseAction(
  input: Omit<Department, 'id'>,
): Promise<BuildXState> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const code = input.code.trim().toUpperCase();
  const { data: inserted, error } = await supabase
    .from('departments')
    .insert({
      department_code: code,
      department_name: input.name.trim(),
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);

  const hodDir = await readJsonSetting<
    Record<
      string,
      { hodName?: string; hodEmail?: string; establishedYear?: number; building?: string; status?: 'Active' | 'Inactive' }
    >
  >(supabase, 'department_hod_directory', {});
  hodDir[code] = {
    hodName: input.hodName ?? undefined,
    hodEmail: input.hodEmail ?? undefined,
    establishedYear: input.establishedYear,
    building: input.building,
    status: input.status,
  };
  await writeJsonSetting(supabase, 'department_hod_directory', hodDir, actorCtx.user?.id);

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Account Updated',
    summary: `Created department ${input.name} (${code})`,
    entityTable: 'departments',
    entityId: inserted?.id,
    departmentCode: code,
  });

  return loadSupabaseBuildXState(actorCtx.user);
}

export async function updateDepartmentInSupabaseAction(
  id: string,
  input:
    | { mode: 'assign_hod'; hodName: string; hodEmail: string }
    | { mode: 'toggle_status' }
    | { mode: 'patch'; patch: Partial<Department> },
): Promise<BuildXState | null> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const { data: dept } = await supabase.from('departments').select('*').eq('id', id).maybeSingle();
  if (!dept) return null;

  const hodDir = await readJsonSetting<
    Record<
      string,
      { hodName?: string; hodEmail?: string; establishedYear?: number; building?: string; status?: 'Active' | 'Inactive' }
    >
  >(supabase, 'department_hod_directory', {});
  const curMeta = hodDir[dept.department_code] ?? {};

  if (input.mode === 'assign_hod') {
    const emailLower = input.hodEmail.trim().toLowerCase();
    let linkedProfileId: string | null = null;
    if (hasSupabaseAdminEnv()) {
      const authUser = await findSupabaseAuthUserByEmail(emailLower);
      if (authUser?.id) linkedProfileId = authUser.id;
    }
    if (!linkedProfileId) {
      const { data: reg } = await supabase
        .from('student_registry')
        .select('id')
        .ilike('college_email', emailLower)
        .maybeSingle();
      if (reg?.id) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('id')
          .eq('student_registry_id', reg.id)
          .maybeSingle();
        if (prof?.id) linkedProfileId = prof.id;
      }
    }
    if (linkedProfileId) {
      const dbWriter = hasSupabaseAdminEnv() ? createSupabaseAdminClient() : supabase;
      await dbWriter.from('user_roles').upsert(
        { user_id: linkedProfileId, role: 'hod' },
        { onConflict: 'user_id,role', ignoreDuplicates: true },
      );
    }
    hodDir[dept.department_code] = {
      ...curMeta,
      hodName: input.hodName.trim(),
      hodEmail: emailLower,
    };
    await writeJsonSetting(supabase, 'department_hod_directory', hodDir, actorCtx.user?.id);

    await insertAuditAndNotification({
      actorId: actorCtx.user?.id,
      action: 'Account Updated',
      summary: `Assigned ${input.hodName} (${emailLower}) as HOD for ${dept.department_name} (${dept.department_code})`,
      entityTable: 'departments',
      entityId: dept.id,
      departmentCode: dept.department_code,
    });
  } else if (input.mode === 'toggle_status') {
    hodDir[dept.department_code] = {
      ...curMeta,
      status: curMeta.status === 'Inactive' ? 'Active' : 'Inactive',
    };
    await writeJsonSetting(supabase, 'department_hod_directory', hodDir, actorCtx.user?.id);
  } else if (input.mode === 'patch') {
    const patchPayload: Database['public']['Tables']['departments']['Update'] = {};
    if (input.patch.name !== undefined) patchPayload.department_name = input.patch.name.trim();
    if (input.patch.code !== undefined) patchPayload.department_code = input.patch.code.trim().toUpperCase();
    if (Object.keys(patchPayload).length > 0) {
      const { error } = await supabase.from('departments').update(patchPayload).eq('id', id);
      if (error) throw new Error(error.message);
    }
    const targetCode = input.patch.code?.trim().toUpperCase() ?? dept.department_code;
    hodDir[targetCode] = {
      ...curMeta,
      ...(input.patch.establishedYear !== undefined ? { establishedYear: input.patch.establishedYear } : {}),
      ...(input.patch.building !== undefined ? { building: input.patch.building } : {}),
      ...(input.patch.status !== undefined ? { status: input.patch.status } : {}),
    };
    await writeJsonSetting(supabase, 'department_hod_directory', hodDir, actorCtx.user?.id);

    await insertAuditAndNotification({
      actorId: actorCtx.user?.id,
      action: 'Account Updated',
      summary: `Updated department ${input.patch.name ?? dept.department_name}`,
      entityTable: 'departments',
      entityId: dept.id,
      departmentCode: targetCode,
    });
  }

  return loadSupabaseBuildXState(actorCtx.user);
}

export async function createPrincipalInSupabaseAction(
  input: Omit<Principal, 'id' | 'joinedDate'>,
): Promise<BuildXState> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const emailLower = input.email.trim().toLowerCase();
  let resolvedProfileId: string | null = null;

  const { data: reg } = await supabase
    .from('student_registry')
    .select('id')
    .ilike('college_email', emailLower)
    .maybeSingle();

  if (reg?.id) {
    const { data: prof } = await supabase
      .from('profiles')
      .select('id')
      .eq('student_registry_id', reg.id)
      .maybeSingle();
    if (prof?.id) {
      resolvedProfileId = prof.id;
      await supabase.from('user_roles').upsert(
        { user_id: prof.id, role: 'principal' },
        { onConflict: 'user_id,role', ignoreDuplicates: true },
      );
      await supabase
        .from('profiles')
        .update({
          full_name: input.name.trim(),
          phone_number: input.phone?.trim() || null,
          headline: input.institution.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', prof.id);
    }
  }

  const existingPrincipals = await readJsonSetting<Principal[]>(
    supabase,
    'principal_directory',
    [],
  );
  const newPrincipal: Principal = {
    id: resolvedProfileId ?? crypto.randomUUID(),
    name: input.name.trim(),
    email: emailLower,
    institution: input.institution.trim(),
    phone: input.phone?.trim() || undefined,
    joinedDate: new Date().toISOString().slice(0, 10),
    active: input.active,
  };
  const nextPrincipals = [
    newPrincipal,
    ...existingPrincipals.filter((p) => p.email.trim().toLowerCase() !== emailLower),
  ];
  await writeJsonSetting(supabase, 'principal_directory', nextPrincipals, actorCtx.user?.id);

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Account Updated',
    summary: `Added principal account ${input.name} (${emailLower})`,
  });

  return loadSupabaseBuildXState(actorCtx.user);
}

export async function updatePrincipalInSupabaseAction(
  id: string,
  input:
    | { mode: 'toggle_active' }
    | { mode: 'password_reset'; recipientEmail?: string }
    | { mode: 'patch'; patch: Partial<Principal> },
): Promise<BuildXState | null> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();

  const existingPrincipals = await readJsonSetting<Principal[]>(
    supabase,
    'principal_directory',
    [],
  );
  const dirIdx = existingPrincipals.findIndex((p) => p.id === id);
  const { data: profileTarget } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (dirIdx < 0 && !profileTarget) return null;

  if (input.mode === 'password_reset') {
    const email = input.recipientEmail ?? existingPrincipals[dirIdx]?.email;
    if (email) {
      await requestSupabasePasswordResetEmail(email);
    }
    await insertAuditAndNotification({
      actorId: actorCtx.user?.id,
      action: 'Account Updated',
      summary: `Triggered password reset for ${existingPrincipals[dirIdx]?.name ?? profileTarget?.full_name ?? id}`,
      entityTable: 'profiles',
      entityId: id,
    });
  } else if (input.mode === 'toggle_active') {
    if (dirIdx >= 0) {
      const updated = { ...existingPrincipals[dirIdx]!, active: !existingPrincipals[dirIdx]!.active };
      const next = [...existingPrincipals];
      next[dirIdx] = updated;
      await writeJsonSetting(supabase, 'principal_directory', next, actorCtx.user?.id);
    }
  } else if (input.mode === 'patch') {
    if (profileTarget) {
      const patchPayload: Database['public']['Tables']['profiles']['Update'] = {
        updated_at: new Date().toISOString(),
      };
      if (input.patch.name !== undefined) patchPayload.full_name = input.patch.name.trim();
      if (input.patch.phone !== undefined) patchPayload.phone_number = input.patch.phone || null;
      if (input.patch.institution !== undefined) patchPayload.headline = input.patch.institution.trim();
      await supabase.from('profiles').update(patchPayload).eq('id', id);
    }
    if (dirIdx >= 0) {
      const cur = existingPrincipals[dirIdx]!;
      const next = [...existingPrincipals];
      next[dirIdx] = {
        ...cur,
        ...(input.patch.name !== undefined ? { name: input.patch.name.trim() } : {}),
        ...(input.patch.email !== undefined ? { email: input.patch.email.trim().toLowerCase() } : {}),
        ...(input.patch.institution !== undefined ? { institution: input.patch.institution.trim() } : {}),
        ...(input.patch.phone !== undefined ? { phone: input.patch.phone } : {}),
        ...(input.patch.active !== undefined ? { active: input.patch.active } : {}),
      };
      await writeJsonSetting(supabase, 'principal_directory', next, actorCtx.user?.id);
    }
  }

  return loadSupabaseBuildXState(actorCtx.user);
}

export async function deletePrincipalInSupabaseAction(id: string): Promise<BuildXState | null> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();

  const existingPrincipals = await readJsonSetting<Principal[]>(
    supabase,
    'principal_directory',
    [],
  );
  const nextPrincipals = existingPrincipals.filter((p) => p.id !== id);
  const removedFromDir = nextPrincipals.length < existingPrincipals.length;

  const { data: roleRow } = await supabase
    .from('user_roles')
    .select('id')
    .eq('user_id', id)
    .eq('role', 'principal')
    .maybeSingle();

  if (!removedFromDir && !roleRow) return null;

  if (removedFromDir) {
    await writeJsonSetting(supabase, 'principal_directory', nextPrincipals, actorCtx.user?.id);
  }
  if (roleRow) {
    await supabase.from('user_roles').delete().eq('id', roleRow.id);
  }

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Account Updated',
    summary: `Removed principal access for ${id}`,
    entityTable: 'profiles',
    entityId: id,
  });

  return loadSupabaseBuildXState(actorCtx.user);
}

export async function applyProjectDecisionInSupabaseAction(
  projectId: string,
  status: ProjectStatus,
  note?: string,
  actorUser?: UserAccount | null,
  emailOverride?: { subject?: string; body?: string; templateId?: string },
): Promise<{
  state: BuildXState;
  recipientsCount: number;
  deliveryMode: string;
  linkedTicket?: TicketRecord;
} | null> {
  const supabase = await createSupabaseServerClient();
  const resolvedActor = actorUser ?? (await resolveActor()).user;
  const currentState = await loadSupabaseBuildXState(resolvedActor);
  const proj = currentState.projects.find((p) => p.id === projectId);
  if (!proj) return null;

  const cleanNote = note?.trim() || undefined;
  const dbStatus = toDbProjectStatus(status);
  const recipients = getProjectAssociatedRecipients(currentState, projectId);
  const defaultDecisionEmail = buildProjectDecisionEmail({
    projectTitle: proj.title,
    projectCode: proj.code,
    status,
    note: cleanNote,
  });
  const decisionEmail = {
    subject: emailOverride?.subject?.trim() || defaultDecisionEmail.subject,
    body: emailOverride?.body?.trim() || defaultDecisionEmail.body,
  };
  const planned = buildRoleFormattedDispatches(recipients, {
    subject: decisionEmail.subject,
    body: decisionEmail.body,
    senderName: currentState.settings.email.senderName,
    platformName: currentState.settings.general.platformName,
  });

  const { data: saved, error } = await (supabase as unknown as SupabaseClient)
    .from('projects')
    .update({
      status: dbStatus,
      reviewed_by: isUuid(resolvedActor?.id) ? resolvedActor!.id : null,
      review_notes: cleanNote ?? null,
      published_at: dbStatus === 'approved' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', projectId)
    .eq('review_claimed_by', resolvedActor?.id ?? '')
    .select('id');

  if (error) throw new Error(error.message);
  if (!saved?.length) throw new Error('Click Start Review before recording a decision.');

  const relayResult =
    planned.dispatches.length > 0
      ? await dispatchEmailsThroughRelay(
          planned.dispatches,
          decisionEmail.subject,
          currentState.settings.email,
        )
      : { deliveryMode: 'server_queue' as const };

  if (isUuid(resolvedActor?.id)) {
    await supabase.from('project_review_events').insert({
      project_id: projectId,
      reviewer_id: resolvedActor!.id,
      action: dbStatus,
      previous_status: toDbProjectStatus(proj.status),
      new_status: dbStatus,
      comments: cleanNote ?? null,
    });
  }

  if (planned.dispatches.length > 0) {
    await enqueueEmailOutboxRows(
      supabase,
      planned.dispatches.map((d) => ({
        toEmail: d.email,
        subject: decisionEmail.subject,
        textBody: d.formattedEmail,
        status: relayResult.deliveryMode === 'smtp' ? 'sent' : 'queued',
        sentAt: relayResult.deliveryMode === 'smtp' ? new Date().toISOString() : null,
        createdBy: isUuid(resolvedActor?.id) ? resolvedActor!.id : null,
        payload: { project_id: projectId, status },
      })),
    );
  }

  const { syncProjectDecisionToLinkedTicketSupabase } = await import(
    '@/lib/actions/supabase-tickets'
  );
  const linkedTicket = await syncProjectDecisionToLinkedTicketSupabase(
    proj,
    status,
    cleanNote,
    resolvedActor,
  );

  await insertAuditAndNotification({
    actorId: resolvedActor?.id,
    action: status === 'Approved' ? 'Approved' : status === 'Rejected' ? 'Rejected' : 'Revision Required',
    summary: `Updated project "${proj.title}" (${proj.code}) from ${proj.status} to ${status}.`,
    entityTable: 'projects',
    entityId: projectId,
    departmentCode: proj.departmentCode,
    previousStatus: proj.status,
    newStatus: status,
    reasonOrNote: cleanNote,
    recipientsNotified: planned.dispatches.length,
  });

  const state = await loadSupabaseBuildXState(resolvedActor);
  return {
    state,
    recipientsCount: planned.dispatches.length,
    deliveryMode: relayResult.deliveryMode,
    linkedTicket,
  };
}

export async function appendProjectCommentInSupabaseAction(
  projectId: string,
  text: string,
  actorUser?: UserAccount | null,
): Promise<BuildXState | null> {
  const supabase = await createSupabaseServerClient();
  const resolvedActor = actorUser ?? (await resolveActor()).user;
  const currentState = await loadSupabaseBuildXState(resolvedActor);
  const proj = currentState.projects.find((p) => p.id === projectId);
  if (!proj) return null;

  if (isUuid(resolvedActor?.id)) {
    const { error } = await supabase.from('project_review_events').insert({
      project_id: projectId,
      reviewer_id: resolvedActor!.id,
      action: 'comment',
      previous_status: toDbProjectStatus(proj.status),
      new_status: toDbProjectStatus(proj.status),
      comments: text.trim(),
    });
    if (error) throw new Error(error.message);
  }

  const { syncProjectCommentToLinkedTicketSupabase } = await import(
    '@/lib/actions/supabase-tickets'
  );
  await syncProjectCommentToLinkedTicketSupabase(proj, text.trim(), resolvedActor);

  await insertAuditAndNotification({
    actorId: resolvedActor?.id,
    action: 'Comment Added',
    summary: `Added review comment on ${proj.title} (${proj.code})`,
    entityTable: 'projects',
    entityId: projectId,
    departmentCode: proj.departmentCode,
    reasonOrNote: text.trim(),
  });

  return loadSupabaseBuildXState(resolvedActor);
}

export async function createProjectSubmissionInSupabaseAction(
  input: {
    title: string;
    category: string;
    departmentCode: string;
    supervisor?: string;
    abstract: string;
    documentName?: string;
    documentSummary?: string;
  },
  actorUser: UserAccount,
): Promise<{
  state: BuildXState;
  project: ProjectSubmission;
  linkedTicket: TicketRecord;
}> {
  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: inserted, error } = await supabase
    .from('projects')
    .insert({
      title: input.title.trim(),
      description: input.abstract.trim(),
      category: input.category.trim() || 'Engineering',
      submission_type: 'student_project',
      status: 'pending',
      submitted_by: actorUser.id,
      technologies: [],
    })
    .select('id')
    .single();

  if (error || !inserted) throw new Error(error?.message || 'Failed to create project.');

  const code = `PR-${inserted.id.slice(0, 6).toUpperCase()}`;
  const project: ProjectSubmission = {
    id: inserted.id,
    code,
    title: input.title.trim(),
    category: input.category.trim() || 'Engineering',
    studentName: actorUser.name,
    studentId: actorUser.studentId ?? `BX2026${input.departmentCode.slice(0, 2)}`,
    departmentCode: input.departmentCode,
    departmentName: input.departmentCode,
    supervisor: input.supervisor?.trim() || 'Department Supervisor',
    submittedDate: today,
    status: 'Pending',
    abstract: input.abstract.trim(),
    documents: [],
    comments: [],
    history: [{ id: `h-${Date.now()}`, action: 'Submitted', actor: actorUser.name, timestamp: nowStamp() }],
  };

  const { ensureLinkedProjectReviewTicketSupabase } = await import(
    '@/lib/actions/supabase-tickets'
  );
  const { ticket: linkedTicket } = await ensureLinkedProjectReviewTicketSupabase(
    project,
    actorUser,
    actorUser.email,
  );

  await insertAuditAndNotification({
    actorId: actorUser.id,
    action: 'Submitted',
    summary: `Submitted project ${project.title} (${project.code})`,
    entityTable: 'projects',
    entityId: inserted.id,
    departmentCode: project.departmentCode,
    newStatus: 'Pending',
  });

  const state = await loadSupabaseBuildXState(actorUser);
  return { state, project, linkedTicket };
}

export async function submitProjectRevisionInSupabaseAction(
  projectId: string,
  input: {
    documentName: string;
    documentSummary: string;
    revisionNote: string;
  },
  actorUser: UserAccount,
): Promise<{
  state: BuildXState;
  project: ProjectSubmission;
  linkedTicket: TicketRecord;
} | null> {
  const supabase = await createSupabaseServerClient();
  const currentState = await loadSupabaseBuildXState(actorUser);
  const proj = currentState.projects.find((p) => p.id === projectId);
  if (!proj) return null;

  const nextStatus: ProjectStatus =
    proj.status === 'Revision Required' ? 'Under Review' : proj.status;
  const dbStatus = toDbProjectStatus(nextStatus);

  const { error } = await supabase
    .from('projects')
    .update({ status: dbStatus, updated_at: new Date().toISOString() })
    .eq('id', projectId);
  if (error) throw new Error(error.message);

  if (isUuid(actorUser.id)) {
    await supabase.from('project_review_events').insert({
      project_id: projectId,
      reviewer_id: actorUser.id,
      action: 'revision_submitted',
      previous_status: toDbProjectStatus(proj.status),
      new_status: dbStatus,
      comments: `${input.documentName.trim()}: ${input.revisionNote.trim()}`,
    });
  }

  const updatedProj: ProjectSubmission = {
    ...proj,
    status: nextStatus,
  };

  const { recordProjectRevisionOnLinkedTicketSupabase } = await import(
    '@/lib/actions/supabase-tickets'
  );
  const linkedTicket = await recordProjectRevisionOnLinkedTicketSupabase(
    updatedProj,
    input.revisionNote.trim(),
    input.documentName.trim(),
    actorUser,
  );

  await insertAuditAndNotification({
    actorId: actorUser.id,
    action: 'Project Updated',
    summary: `Submitted revision "${input.documentName.trim()}" on ${proj.code}`,
    entityTable: 'projects',
    entityId: projectId,
    departmentCode: proj.departmentCode,
    previousStatus: proj.status,
    newStatus: nextStatus,
    reasonOrNote: input.revisionNote.trim(),
  });

  const state = await loadSupabaseBuildXState(actorUser);
  return { state, project: updatedProj, linkedTicket };
}

export async function updatePlatformSettingsSectionInSupabaseAction<
  K extends keyof PlatformSettings,
>(section: K, data: PlatformSettings[K], label: string): Promise<BuildXState> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();

  const { error } = await supabase.from('buildx_platform_settings').upsert(
    {
      setting_key: section,
      setting_value: data as unknown as NonNullable<Json>,
      updated_by: isUuid(actorCtx.user?.id) ? actorCtx.user!.id : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' },
  );
  if (error) throw new Error(error.message);

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Settings Updated',
    summary: `Saved ${label} configuration`,
    entityTable: 'buildx_platform_settings',
  });

  return loadSupabaseBuildXState(actorCtx.user);
}

export async function sendAndLogEmailCampaignInSupabaseAction(input: {
  subject: string;
  body: string;
  audienceSummary: string;
  recipients: {
    name: string;
    email: string;
    role: 'Student' | 'HOD' | 'Principal' | 'Custom';
    departmentCode?: string;
    departmentName?: string;
    institution?: string;
  }[];
  attachments?: EmailAttachmentMeta[];
}): Promise<{ state: BuildXState; deliveryNote: string }> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const currentState = await loadSupabaseBuildXState(actorCtx.user);
  const verifiedAttachments = input.attachments ?? [];
  const relayPayloads = await loadAttachmentPayloadsForRelay(verifiedAttachments);

  const planned = buildRoleFormattedDispatches(input.recipients, {
    subject: input.subject.trim(),
    body: input.body.trim(),
    senderName: currentState.settings.email.senderName,
    platformName: currentState.settings.general.platformName,
  });

  const relayResult = await dispatchEmailsThroughRelay(
    planned.dispatches,
    input.subject.trim(),
    currentState.settings.email,
    relayPayloads,
  );

  if (planned.dispatches.length > 0) {
    const campaignId = makeUid('mail');
    await enqueueEmailOutboxRows(
      supabase,
      planned.dispatches.map((d) => ({
        toEmail: d.email,
        subject: input.subject.trim(),
        textBody: d.formattedEmail,
        status: relayResult.deliveryMode === 'smtp' ? 'sent' : 'queued',
        sentAt: relayResult.deliveryMode === 'smtp' ? new Date().toISOString() : null,
        createdBy: isUuid(actorCtx.user?.id) ? actorCtx.user!.id : null,
        payload: {
          campaign_id: campaignId,
          audience_summary: input.audienceSummary,
          delivery_mode: relayResult.deliveryMode,
        },
      })),
    );
  }

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Email Sent',
    summary: `Dispatched email "${input.subject.trim()}" to ${input.recipients.length} recipient(s)`,
    entityTable: 'email_outbox',
    recipientsNotified: input.recipients.length,
  });

  const nextState = await loadSupabaseBuildXState(actorCtx.user);
  return { state: nextState, deliveryNote: relayResult.note };
}

export async function markNotificationsReadInSupabaseAction(id?: string): Promise<BuildXState> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const now = new Date().toISOString();
  if (id) {
    await supabase.from('buildx_notifications').update({ is_read: true, read_at: now }).eq('id', id);
  } else if (actorCtx.user?.id) {
    await supabase
      .from('buildx_notifications')
      .update({ is_read: true, read_at: now })
      .eq('recipient_id', actorCtx.user.id)
      .eq('is_read', false);
  }
  return loadSupabaseBuildXState(actorCtx.user);
}

export async function saveOrUpdateDraftInSupabaseAction(input: {
  draftId?: string;
  to: MailRecipientRef[];
  subject: string;
  body: string;
  projectCode?: string;
  attachments?: EmailAttachmentMeta[];
}): Promise<{ state: BuildXState; draft: MailMessage }> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const currentState = await loadSupabaseBuildXState(actorCtx.user);
  const stamp = nowStamp();
  const draftId = input.draftId?.trim() || crypto.randomUUID();
  const verifiedAttachments = input.attachments ?? [];

  const draft: MailMessage = {
    id: draftId,
    folder: 'drafts',
    fromName: currentState.settings.email.senderName,
    fromEmail: currentState.settings.email.senderEmail,
    fromRole: actorCtx.actorRole,
    to: input.to,
    subject: input.subject.trim() || '(no subject)',
    body: input.body,
    snippet: buildMailSnippet(input.body),
    timestamp: stamp,
    read: true,
    starred: false,
    category: 'Draft',
    projectCode: input.projectCode,
    attachments: verifiedAttachments.length > 0 ? verifiedAttachments : undefined,
  };

  if (isUuid(input.draftId)) {
    const existingRes = await supabase
      .from('email_outbox')
      .select('id, payload')
      .eq('id', input.draftId!)
      .maybeSingle();
    if (existingRes.data) {
      const prevPayload =
        existingRes.data.payload &&
        typeof existingRes.data.payload === 'object' &&
        !Array.isArray(existingRes.data.payload)
          ? (existingRes.data.payload as Record<string, unknown>)
          : {};
      await supabase
        .from('email_outbox')
        .update({
          to_email: input.to[0]?.email || currentState.settings.email.senderEmail,
          subject: draft.subject,
          text_body: draft.body,
          status: 'draft',
          payload: {
            ...prevPayload,
            draft_id: draft.id,
            recipients: input.to,
            project_code: input.projectCode,
            attachments: verifiedAttachments,
            read: true,
          } as unknown as NonNullable<Json>,
        })
        .eq('id', input.draftId!);
      return { state: await loadSupabaseBuildXState(actorCtx.user), draft };
    }
  }

  const outboxId = await enqueueEmailOutboxRows(supabase, [
    {
      toEmail: input.to[0]?.email || currentState.settings.email.senderEmail,
      subject: draft.subject,
      textBody: draft.body,
      status: 'draft',
      createdBy: isUuid(actorCtx.user?.id) ? actorCtx.user!.id : null,
      payload: {
        draft_id: draft.id,
        recipients: input.to as unknown as Json,
        project_code: input.projectCode,
        attachments: verifiedAttachments as unknown as Json,
        read: true,
      },
    },
  ]);

  return {
    state: await loadSupabaseBuildXState(actorCtx.user),
    draft: outboxId ? { ...draft, id: outboxId } : draft,
  };
}

export async function sendMailComposeInSupabaseAction(input: {
  draftId?: string;
  to: MailRecipientRef[];
  subject: string;
  body: string;
  inReplyToId?: string;
  category?: string;
  projectCode?: string;
  attachments?: EmailAttachmentMeta[];
}): Promise<{ state: BuildXState; message: MailMessage; deliveryNote: string }> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const currentState = await loadSupabaseBuildXState(actorCtx.user);
  const stamp = nowStamp();
  const verifiedAttachments = input.attachments ?? [];
  const relayPayloads = await loadAttachmentPayloadsForRelay(verifiedAttachments);

  const planned = buildRoleFormattedDispatches(
    input.to.map((r) => ({
      name: r.name,
      email: r.email,
      role: (r.role ?? 'Custom') as 'Student' | 'HOD' | 'Principal' | 'Custom',
      departmentCode: r.departmentCode,
    })),
    {
      subject: input.subject.trim(),
      body: input.body.trim(),
      senderName: currentState.settings.email.senderName,
      platformName: currentState.settings.general.platformName,
    },
  );

  const relayResult = await dispatchEmailsThroughRelay(
    planned.dispatches,
    input.subject.trim(),
    currentState.settings.email,
    relayPayloads,
  );

  let sentOutboxId: string | null = null;
  if (planned.dispatches.length > 0) {
    sentOutboxId = await enqueueEmailOutboxRows(
      supabase,
      planned.dispatches.map((d) => ({
        toEmail: d.email,
        subject: input.subject.trim(),
        textBody: d.formattedEmail,
        status: relayResult.deliveryMode === 'smtp' ? 'sent' : 'queued',
        sentAt: relayResult.deliveryMode === 'smtp' ? new Date().toISOString() : null,
        createdBy: isUuid(actorCtx.user?.id) ? actorCtx.user!.id : null,
        payload: {
          category: input.category ?? 'Direct Message',
          project_code: input.projectCode,
          recipients: input.to as unknown as Json,
          attachments: verifiedAttachments as unknown as Json,
          read: true,
        },
      })),
    );
  }
  if (isUuid(input.draftId)) {
    await supabase.from('email_outbox').delete().eq('id', input.draftId!).eq('status', 'draft');
  }

  const message: MailMessage = {
    id: sentOutboxId ?? crypto.randomUUID(),
    folder: 'sent',
    fromName: currentState.settings.email.senderName,
    fromEmail: currentState.settings.email.senderEmail,
    fromRole: actorCtx.actorRole,
    to: input.to,
    subject: input.subject.trim(),
    body: input.body.trim(),
    snippet: buildMailSnippet(input.body),
    timestamp: stamp,
    read: true,
    starred: false,
    category: input.category || 'Direct Message',
    projectCode: input.projectCode,
    deliveryMode: relayResult.deliveryMode,
    recipientCount: input.to.length,
    attachments: verifiedAttachments.length > 0 ? verifiedAttachments : undefined,
  };

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Email Sent',
    summary: `Sent composed message "${message.subject}" to ${input.to.length} recipient(s)`,
    entityTable: 'email_outbox',
    recipientsNotified: input.to.length,
  });

  return {
    state: await loadSupabaseBuildXState(actorCtx.user),
    message,
    deliveryNote: relayResult.note,
  };
}

export async function mutateSingleMailInSupabaseAction(
  id: string,
  action:
    | 'mark_read'
    | 'mark_unread'
    | 'toggle_star'
    | 'move_to_trash'
    | 'restore'
    | 'delete_forever',
): Promise<BuildXState | null> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  if (action === 'delete_forever') {
    await supabase.from('email_outbox').delete().eq('id', id);
  } else if (action === 'move_to_trash') {
    await supabase.from('email_outbox').update({ status: 'archived' }).eq('id', id);
  } else if (action === 'restore') {
    await supabase.from('email_outbox').update({ status: 'sent' }).eq('id', id);
  } else {
    const { data: row } = await supabase
      .from('email_outbox')
      .select('payload')
      .eq('id', id)
      .maybeSingle();
    if (!row) return null;
    const prevPayload =
      row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
        ? (row.payload as Record<string, unknown>)
        : {};
    const nextPayload = { ...prevPayload };
    if (action === 'mark_read') nextPayload.read = true;
    else if (action === 'mark_unread') nextPayload.read = false;
    else if (action === 'toggle_star') nextPayload.starred = !Boolean(prevPayload.starred);
    await supabase
      .from('email_outbox')
      .update({ payload: nextPayload as unknown as NonNullable<Json> })
      .eq('id', id);
  }
  return loadSupabaseBuildXState(actorCtx.user);
}

export async function bulkMutateMailInSupabaseAction(
  ids: string[],
  action:
    | 'mark_read'
    | 'mark_unread'
    | 'star'
    | 'unstar'
    | 'move_to_trash'
    | 'restore'
    | 'delete_forever'
    | 'empty_trash',
): Promise<BuildXState> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  if (action === 'empty_trash') {
    await supabase.from('email_outbox').delete().eq('status', 'archived');
  } else if (action === 'delete_forever') {
    await supabase.from('email_outbox').delete().in('id', ids);
  } else if (action === 'move_to_trash') {
    await supabase.from('email_outbox').update({ status: 'archived' }).in('id', ids);
  } else if (action === 'restore') {
    await supabase.from('email_outbox').update({ status: 'sent' }).in('id', ids);
  } else if (ids.length > 0) {
    const { data: rows } = await supabase.from('email_outbox').select('id, payload').in('id', ids);
    for (const row of rows ?? []) {
      const prevPayload =
        row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
          ? (row.payload as Record<string, unknown>)
          : {};
      const nextPayload = { ...prevPayload };
      if (action === 'mark_read') nextPayload.read = true;
      else if (action === 'mark_unread') nextPayload.read = false;
      else if (action === 'star') nextPayload.starred = true;
      else if (action === 'unstar') nextPayload.starred = false;
      await supabase
        .from('email_outbox')
        .update({ payload: nextPayload as unknown as NonNullable<Json> })
        .eq('id', row.id);
    }
  }
  return loadSupabaseBuildXState(actorCtx.user);
}

export async function createEmailTemplateInSupabaseAction(input: {
  title: string;
  category: EmailTemplateCategory;
  description: string;
  subject: string;
  body: string;
}): Promise<{ state: BuildXState; template: EmailTemplate }> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const keySlug = `${input.category.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${input.title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')}`;

  const { data: inserted, error } = await supabase
    .from('email_templates')
    .insert({
      template_key: keySlug,
      subject_template: input.subject.trim(),
      text_template: input.body.trim(),
      html_template: `<p>${input.body.trim()}</p>`,
      is_active: true,
    })
    .select('*')
    .single();
  if (error || !inserted) throw new Error(error?.message || 'Failed to create email template.');

  const template: EmailTemplate = {
    id: inserted.id,
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    subject: inserted.subject_template,
    body: inserted.text_template ?? input.body.trim(),
    createdAt: inserted.updated_at,
    updatedAt: inserted.updated_at,
    createdBy: actorCtx.actor,
  };

  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Email Sent',
    summary: `Created email template "${template.title}"`,
    entityTable: 'email_templates',
    entityId: inserted.id,
  });

  return { state: await loadSupabaseBuildXState(actorCtx.user), template };
}

export async function deleteEmailTemplateInSupabaseAction(id: string): Promise<BuildXState | null> {
  const supabase = await createSupabaseServerClient();
  const actorCtx = await resolveActor();
  const { error } = await supabase.from('email_templates').delete().eq('id', id);
  if (error) return null;
  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Settings Updated',
    summary: `Deleted email template ${id}`,
    entityTable: 'email_templates',
    entityId: id,
  });
  return loadSupabaseBuildXState(actorCtx.user);
}

export async function switchRolePreviewInSupabaseAction(
  roleId: UserAccount['role'],
): Promise<BuildXState> {
  const actorCtx = await resolveActor();
  const state = await loadSupabaseBuildXState(actorCtx.user);
  return { ...state, activeRolePreview: roleId };
}

export async function recordSignOutEventInSupabaseAction(): Promise<BuildXState> {
  const actorCtx = await resolveActor();
  await insertAuditAndNotification({
    actorId: actorCtx.user?.id,
    action: 'Access & Roles',
    summary: 'Signed out of BuildX console session',
  });
  return loadSupabaseBuildXState(null);
}

export async function appendBuildXNotificationAndAuditInSupabaseAction(input: {
  actorUser?: UserAccount | null;
  action?: AuditActionType;
  summary?: string;
  affectedEntity?: string;
  departmentCode?: string;
  recipientsNotified?: number;
  notification?: { title: string; description: string; targetRoute: string };
  audit?: {
    action: AuditActionType;
    summary: string;
    affectedEntity?: string;
    departmentCode?: string;
    recipientsNotified?: number;
    reasonOrNote?: string;
    previousStatus?: string;
    newStatus?: string;
  };
  notifications?: Array<{
    id?: string;
    title: string;
    description: string;
    targetRoute: string;
  }>;
  activityAction?: string;
  activityTarget?: string;
}): Promise<BuildXState> {
  const supabase = await createSupabaseServerClient();
  const actorId = isUuid(input.actorUser?.id) ? input.actorUser!.id : null;
  const auditAction = input.audit?.action ?? input.action;
  const auditSummary = input.audit?.summary ?? input.summary;

  if (auditAction && auditSummary) {
    await supabase.from('buildx_audit_logs').insert({
      actor_id: actorId,
      action: auditAction,
      entity_table: 'buildx_platform',
      metadata: {
        summary: auditSummary,
        affectedEntity: input.audit?.affectedEntity ?? input.affectedEntity,
        departmentCode: input.audit?.departmentCode ?? input.departmentCode,
        recipientsNotified: input.audit?.recipientsNotified ?? input.recipientsNotified,
        reasonOrNote: input.audit?.reasonOrNote,
      },
    });
  }

  const allNotifications = [
    ...(input.notification ? [input.notification] : []),
    ...(input.notifications ?? []),
  ];
  if (allNotifications.length > 0 && actorId) {
    await supabase.from('buildx_notifications').insert(
      allNotifications.map((n) => ({
        recipient_id: actorId,
        notification_type: 'admin_event',
        title: n.title,
        message: n.description,
        is_read: false,
      })),
    );
  }

  return loadSupabaseBuildXState(input.actorUser);
}

export async function recordPersonalizedEmailBatchLogInSupabaseAction(input: {
  actorUser: UserAccount;
  subject: string;
  audienceSummary: string;
  recipients: { name: string; email: string; departmentCode?: string }[];
  bodyPreview: string;
  deliveryMode: 'smtp' | 'server_queue';
  auditSummary: string;
  attachments?: EmailAttachmentMeta[];
  rolePreviews?: Array<{
    role: 'Student' | 'HOD' | 'Principal' | 'Custom';
    recipientEmail: string;
    formattedEmail: string;
  }>;
}): Promise<BuildXState> {
  await insertAuditAndNotification({
    actorId: input.actorUser.id,
    action: 'Email Sent',
    summary: input.auditSummary,
    entityTable: 'email_outbox',
    recipientsNotified: input.recipients.length,
  });

  return loadSupabaseBuildXState(input.actorUser);
}
