import 'server-only';

import crypto from 'node:crypto';
import type {
  AddOrganizationMemberInput,
  CreateOrUpdateOrganizationInput,
  DomainUpsertInput,
  OfficialOrgEmailInput,
} from '@/lib/organizations';
import { dispatchPersonalizedEmailItems } from '@/lib/email-transport';
import {
  canCreateOrganization,
  canManageOrganizationDirect,
  canManageOrganizations,
  canSendOfficialOrganizationEmails,
  canViewOrganization,
} from '@/lib/permissions';
import { enqueueEmailOutboxRows } from '@/lib/supabase/outbox';
import {
  getOrganizationBundleFromSupabase,
  listOrganizationsFromSupabase,
} from '@/lib/queries/organizations';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import { appendBuildXNotificationAndAuditInSupabaseAction } from '@/lib/actions/supabase-state';
import { findSupabaseAuthUserByEmail } from '@/lib/supabase/auth';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  EventRecord,
  OrganizationApprovalStatus,
  OrganizationDetailBundle,
  OrganizationDomain,
  OrganizationInvitation,
  OrganizationMember,
  OrganizationRecord,
  OrganizationSubmission,
  UserAccount,
} from '@/types/buildx';
import type { Database } from '@/types/database';

function isUuid(value: string | undefined): boolean {
  return Boolean(
    value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim()),
  );
}

function toDbOrgStatus(status?: string): string {
  switch ((status ?? '').toLowerCase()) {
    case 'recruiting':
      return 'recruiting';
    case 'inactive':
      return 'inactive';
    default:
      return 'active';
  }
}

export async function listOrganizationsSupabaseAction(
  viewer?: UserAccount | null,
): Promise<OrganizationRecord[]> {
  return listOrganizationsFromSupabase(viewer);
}

export async function getOrganizationByIdSupabaseAction(
  orgId: string,
  viewer?: UserAccount | null,
): Promise<OrganizationRecord | null> {
  const all = await listOrganizationsFromSupabase(viewer);
  const org = all.find((o) => o.id === orgId || o.code === orgId) ?? null;
  if (!org) return null;
  if (viewer && !canViewOrganization(viewer, org.id)) return null;
  return org;
}

export async function listOrganizationEventsSupabaseAction(
  orgId: string,
  viewer: UserAccount,
): Promise<EventRecord[]> {
  const bundle = await getOrganizationBundleFromSupabase(orgId, viewer);
  return bundle?.events ?? [];
}

export async function getOrganizationBundleSupabaseAction(
  orgId: string,
  viewer: UserAccount,
): Promise<OrganizationDetailBundle | null> {
  const org = await getOrganizationByIdSupabaseAction(orgId, viewer);
  if (!org) return null;
  return getOrganizationBundleFromSupabase(org.id, viewer);
}

export async function createOrganizationInSupabaseAction(
  input: CreateOrUpdateOrganizationInput,
  actor: UserAccount,
): Promise<OrganizationRecord> {
  if (!canCreateOrganization(actor)) {
    throw new Error('Only Super Admin or Admin can create organizations.');
  }

  const supabase = await createSupabaseServerClient();
  const slug = (input.code || input.name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const { data, error } = await supabase
    .from('buildx_organizations')
    .insert({
      name: input.name.trim(),
      organization_type: input.category?.trim() || 'Club',
      description: input.description.trim(),
      slug: slug || `org-${crypto.randomBytes(2).toString('hex')}`,
      status: toDbOrgStatus(input.status),
      created_by: actor.id,
    })
    .select('id')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to create organization.');

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Organization Created',
    entity_table: 'buildx_organizations',
    entity_id: data.id,
    metadata: { summary: `Created organization "${input.name.trim()}".` },
  });

  await appendBuildXNotificationAndAuditInSupabaseAction({
    actorUser: actor,
    activityAction: 'created organization',
    activityTarget: input.name.trim(),
    audit: {
      action: 'Account Updated',
      summary: `Created student organization "${input.name.trim()}".`,
    },
  });

  const created = await getOrganizationByIdSupabaseAction(data.id, actor);
  if (!created) throw new Error('Organization created but failed to reload.');
  return created;
}

export async function updateOrganizationInSupabaseAction(
  orgId: string,
  input: Partial<CreateOrUpdateOrganizationInput>,
  actor: UserAccount,
): Promise<{ organization?: OrganizationRecord; submission?: OrganizationSubmission }> {
  const existing = await getOrganizationByIdSupabaseAction(orgId, actor);
  if (!existing) throw new Error('Organization not found.');
  if (!canManageOrganizationDirect(actor, existing.id)) {
    throw new Error('Permission denied to update this organization.');
  }

  const supabase = await createSupabaseServerClient();
  const payload: Database['public']['Tables']['buildx_organizations']['Update'] = {
    updated_at: new Date().toISOString(),
  };
  if (input.name !== undefined) payload.name = input.name.trim();
  if (input.description !== undefined) payload.description = input.description.trim();
  if (input.category !== undefined) payload.organization_type = input.category.trim();
  if (input.status !== undefined) payload.status = toDbOrgStatus(input.status);
  if (input.code !== undefined) {
    payload.slug = input.code
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
  }

  const { error } = await supabase
    .from('buildx_organizations')
    .update(payload)
    .eq('id', existing.id);

  if (error) throw new Error(error.message);

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Organization Updated',
    entity_table: 'buildx_organizations',
    entity_id: existing.id,
    metadata: { summary: `Updated details for organization "${input.name?.trim() ?? existing.name}".` },
  });

  const updated = await getOrganizationByIdSupabaseAction(existing.id, actor);
  return { organization: updated ?? existing };
}

export async function createOrSubmitDomainInSupabaseAction(
  orgId: string,
  input: DomainUpsertInput,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{ domain?: OrganizationDomain; submission?: OrganizationSubmission }> {
  void orgId;
  void input;
  void actor;
  void options;
  throw new Error('Organization sub-domains are not stored separately in the BuildX main database schema.');
}

export async function updateOrSubmitDomainInSupabaseAction(
  orgId: string,
  domainId: string,
  input: Partial<DomainUpsertInput>,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{ domain?: OrganizationDomain; submission?: OrganizationSubmission }> {
  void orgId;
  void domainId;
  void input;
  void actor;
  void options;
  throw new Error('Organization sub-domains are not stored separately in the BuildX main database schema.');
}

async function resolveStudentProfileId(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  input: { studentId?: string; email?: string },
): Promise<string | null> {
  if (isUuid(input.studentId)) return input.studentId!.trim();
  if (input.studentId?.trim()) {
    const { data: byRoll } = await supabase
      .from('profiles')
      .select('id')
      .ilike('roll_number', input.studentId.trim())
      .maybeSingle();
    if (byRoll?.id) return byRoll.id;
  }
  if (input.email?.trim()) {
    const { data: reg } = await supabase
      .from('student_registry')
      .select('id')
      .ilike('college_email', input.email.trim())
      .maybeSingle();
    if (reg?.id) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('id')
        .eq('student_registry_id', reg.id)
        .maybeSingle();
      if (prof?.id) return prof.id;
    }
  }
  return null;
}

export async function addOrSubmitOrganizationMemberInSupabaseAction(
  orgId: string,
  input: AddOrganizationMemberInput,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{ member?: OrganizationMember; submission?: OrganizationSubmission }> {
  void options;
  const org = await getOrganizationByIdSupabaseAction(orgId, actor);
  if (!org) throw new Error('Organization not found.');
  if (!canManageOrganizations(actor) && actor.organizationId !== org.id) {
    throw new Error('Permission denied.');
  }

  const supabase = await createSupabaseServerClient();
  const profileId = await resolveStudentProfileId(supabase, {
    studentId: input.studentId,
    email: input.email,
  });
  if (!profileId) {
    throw new Error(`No BuildX student profile found for "${input.studentId || input.email}".`);
  }

  const position =
    input.roleTitle?.trim() ||
    input.designation?.trim() ||
    input.leadershipRole ||
    input.hierarchyTier ||
    'Member';

  const { data: inserted, error } = await supabase
    .from('buildx_organization_members')
    .insert({
      organization_id: org.id,
      student_id: profileId,
      position,
      membership_status: (input.status ?? 'Active').toLowerCase(),
      joined_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (error || !inserted) throw new Error(error?.message || 'Failed to add member.');

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Member Added',
    entity_table: 'buildx_organizations',
    entity_id: org.id,
    metadata: { summary: `Added ${input.name} (${position}) to ${org.name}.` },
  });

  const bundle = await getOrganizationBundleFromSupabase(org.id, actor);
  const member = bundle?.members.find((m) => m.id === inserted.id);
  return { member };
}

export async function updateOrSubmitOrganizationMemberInSupabaseAction(
  orgId: string,
  memberId: string,
  input: Record<string, unknown>,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{ member?: OrganizationMember; submission?: OrganizationSubmission }> {
  void options;
  const org = await getOrganizationByIdSupabaseAction(orgId, actor);
  if (!org) throw new Error('Organization not found.');
  if (!canManageOrganizations(actor) && actor.organizationId !== org.id) {
    throw new Error('Permission denied.');
  }

  const supabase = await createSupabaseServerClient();
  const payload: Database['public']['Tables']['buildx_organization_members']['Update'] = {};
  if (typeof input.roleTitle === 'string' && input.roleTitle.trim()) {
    payload.position = input.roleTitle.trim();
  } else if (typeof input.leadershipRole === 'string' && input.leadershipRole.trim()) {
    payload.position = input.leadershipRole.trim();
  }
  if (typeof input.status === 'string') {
    payload.membership_status = input.status.toLowerCase();
  }

  const { error } = await supabase
    .from('buildx_organization_members')
    .update(payload)
    .eq('id', memberId)
    .eq('organization_id', org.id);

  if (error) throw new Error(error.message);

  const bundle = await getOrganizationBundleFromSupabase(org.id, actor);
  return { member: bundle?.members.find((m) => m.id === memberId) };
}

export async function removeOrSubmitOrganizationMemberInSupabaseAction(
  orgId: string,
  memberId: string,
  actor: UserAccount,
): Promise<{ removed?: boolean; submission?: OrganizationSubmission }> {
  const org = await getOrganizationByIdSupabaseAction(orgId, actor);
  if (!org) throw new Error('Organization not found.');
  if (!canManageOrganizations(actor) && actor.organizationId !== org.id) {
    throw new Error('Permission denied.');
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('buildx_organization_members')
    .update({ membership_status: 'removed' })
    .eq('id', memberId)
    .eq('organization_id', org.id);

  if (error) throw new Error(error.message);

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Member Removed',
    entity_table: 'buildx_organizations',
    entity_id: org.id,
    metadata: { summary: `Marked organization member ${memberId} as removed.` },
  });

  return { removed: true };
}

export async function listOrganizationSubmissionsSupabaseAction(
  viewer: UserAccount,
  filters?: { organizationId?: string; status?: OrganizationApprovalStatus | 'All' },
): Promise<OrganizationSubmission[]> {
  void viewer;
  void filters;
  // Approval submissions are not a separate table in the BUILDX-main schema.
  return [];
}

export async function reviewOrganizationSubmissionInSupabaseAction(
  input: { submissionId: string; decision: 'Approved' | 'Rejected'; reason?: string },
  actor: UserAccount,
): Promise<OrganizationSubmission> {
  void input;
  void actor;
  throw new Error('Organization approval queue is not present in the BuildX main database schema.');
}

export async function sendOrganizationLeadInvitationInSupabaseAction(
  input: {
    organizationId: string;
    memberId: string;
    baseUrl?: string;
  },
  actor: UserAccount,
): Promise<{
  invitation: OrganizationInvitation;
  activationUrl: string;
  emailNote: string;
}> {
  const bundle = await getOrganizationBundleFromSupabase(input.organizationId, actor);
  if (!bundle) throw new Error('Organization not found.');
  if (!canManageOrganizations(actor)) {
    throw new Error('Only Super Admin or Admin can dispatch organization lead invitations.');
  }

  const member = bundle.members.find((m) => m.id === input.memberId);
  if (!member || !member.userId) {
    throw new Error('Organization member profile not found.');
  }

  const supabase = await createSupabaseServerClient();
  const { data: invRow, error } = await supabase
    .from('buildx_organization_invitations')
    .insert({
      organization_id: bundle.organization.id,
      invited_by: actor.id,
      invited_student_id: member.userId,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error || !invRow) throw new Error(error?.message || 'Failed to create invitation.');

  const baseOrigin = (input.baseUrl || '').replace(/\/$/, '');
  const activationUrl = `${baseOrigin}/activate?token=${encodeURIComponent(invRow.id)}`;
  const state = await loadSupabaseBuildXState(actor);

  const relayRes = await dispatchPersonalizedEmailItems(
    [
      {
        recipientName: member.name,
        recipientEmail: member.email,
        subject: `[BuildX] Invitation to Lead ${bundle.organization.name}`,
        text: `Hello ${member.name},\n\nYou have been invited as ${member.leadershipRole} for ${bundle.organization.name}.\n\nActivate / respond here: ${activationUrl}`,
      },
    ],
    state.settings.email,
  );

  await enqueueEmailOutboxRows(supabase, [
    {
      toEmail: member.email,
      subject: `[BuildX] Invitation to Lead ${bundle.organization.name}`,
      textBody: `Invitation link: ${activationUrl}`,
      status: relayRes.deliveryMode === 'smtp' ? 'sent' : 'queued',
      createdBy: actor.id,
      payload: { invitation_id: invRow.id, organization_id: bundle.organization.id },
    },
  ]);

  const invitation: OrganizationInvitation = {
    id: invRow.id,
    organizationId: bundle.organization.id,
    organizationName: bundle.organization.name,
    memberId: member.id,
    userId: member.userId,
    name: member.name,
    email: member.email,
    leadershipRole: member.leadershipRole,
    status: 'Pending',
    expiresAt: new Date(Date.parse(invRow.created_at) + 7 * 86400_000).toISOString(),
    invitedByName: actor.name,
    createdAt: invRow.created_at,
  };

  return {
    invitation,
    activationUrl,
    emailNote: relayRes.note,
  };
}

export async function inspectOrganizationInvitationTokenSupabaseAction(rawToken: string): Promise<{
  valid: boolean;
  reason?: string;
  invitation?: OrganizationInvitation;
}> {
  const token = rawToken.trim();
  if (!isUuid(token)) {
    return { valid: false, reason: 'Invalid or unknown activation link.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from('buildx_organization_invitations')
    .select('*')
    .eq('id', token)
    .maybeSingle();

  if (!row) return { valid: false, reason: 'Invalid or unknown activation link.' };

  const [orgRes, profRes] = await Promise.all([
    supabase.from('buildx_organizations').select('name').eq('id', row.organization_id).maybeSingle(),
    supabase
      .from('profiles')
      .select('id, full_name, roll_number, student_registry_id')
      .eq('id', row.invited_student_id)
      .maybeSingle(),
  ]);

  let email = `${(profRes.data?.roll_number || row.invited_student_id).toLowerCase()}@svce.ac.in`;
  if (profRes.data?.student_registry_id) {
    const { data: reg } = await supabase
      .from('student_registry')
      .select('college_email')
      .eq('id', profRes.data.student_registry_id)
      .maybeSingle();
    if (reg?.college_email) email = reg.college_email;
  }

  const statusNormalized = (row.status ?? '').toLowerCase();
  const inv: OrganizationInvitation = {
    id: row.id,
    organizationId: row.organization_id,
    organizationName: orgRes.data?.name,
    userId: row.invited_student_id,
    name: profRes.data?.full_name || 'Invited Lead',
    email,
    leadershipRole: 'Executive Member',
    status: statusNormalized === 'accepted' ? 'Accepted' : statusNormalized === 'declined' ? 'Revoked' : 'Pending',
    expiresAt: new Date(Date.parse(row.created_at) + 7 * 86400_000).toISOString(),
    invitedByName: 'BuildX Admin',
    createdAt: row.created_at,
    acceptedAt: row.responded_at ?? undefined,
  };

  if (statusNormalized === 'accepted') {
    return { valid: false, reason: 'This activation invitation has already been accepted.', invitation: inv };
  }
  if (statusNormalized === 'declined' || statusNormalized === 'revoked') {
    return { valid: false, reason: 'This invitation is no longer active.', invitation: inv };
  }
  return { valid: true, invitation: inv };
}

export async function activateOrganizationLeadAccountInSupabaseAction(input: {
  token: string;
  password: string;
}): Promise<{ user: UserAccount; invitation: OrganizationInvitation }> {
  const check = await inspectOrganizationInvitationTokenSupabaseAction(input.token);
  if (!check.valid || !check.invitation) {
    throw new Error(check.reason ?? 'Invalid invitation link.');
  }
  if (!input.password || input.password.trim().length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const inv = check.invitation;
  const admin = createSupabaseAdminClient();
  const existingAuthUser = await findSupabaseAuthUserByEmail(inv.email);

  let authUserId = inv.userId ?? existingAuthUser?.id;
  if (existingAuthUser) {
    const { error } = await admin.auth.admin.updateUserById(existingAuthUser.id, {
      password: input.password,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
    authUserId = existingAuthUser.id;
  } else {
    const { data: created, error } = await admin.auth.admin.createUser({
      email: inv.email.toLowerCase(),
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: inv.name, organization_id: inv.organizationId },
    });
    if (error || !created.user) throw new Error(error?.message || 'Auth activation failed.');
    authUserId = created.user.id;
  }

  if (!authUserId) throw new Error('Failed to resolve auth user ID.');

  await admin.from('user_roles').upsert(
    { user_id: authUserId, role: 'club_lead' },
    { onConflict: 'user_id,role', ignoreDuplicates: true },
  );

  const nowIso = new Date().toISOString();
  await admin
    .from('buildx_organization_invitations')
    .update({ status: 'accepted', responded_at: nowIso })
    .eq('id', inv.id);

  const user: UserAccount = {
    id: authUserId,
    name: inv.name,
    email: inv.email.toLowerCase(),
    role: 'organization_lead',
    organizationId: inv.organizationId,
    organizationName: inv.organizationName,
    active: true,
    hasPassword: true,
    createdAt: nowIso,
  };

  return {
    user,
    invitation: { ...inv, status: 'Accepted', acceptedAt: nowIso, userId: authUserId },
  };
}

export async function sendOfficialOrganizationEmailsInSupabaseAction(
  orgId: string,
  input: OfficialOrgEmailInput,
  actor: UserAccount,
): Promise<{
  batchId: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  deliveryMode: 'smtp' | 'server_queue';
  note: string;
}> {
  const bundle = await getOrganizationBundleFromSupabase(orgId, actor);
  if (!bundle) throw new Error('Organization not found.');
  if (!canSendOfficialOrganizationEmails(actor)) {
    throw new Error('Permission denied.');
  }

  const activeMembers = bundle.members.filter((m) => m.status !== 'Removed');
  let targets = activeMembers;

  if (input.targetGroup === 'main_lead') {
    targets = activeMembers.filter((m) => m.leadershipRole === 'Main Lead');
  } else if (input.targetGroup === 'co_lead') {
    targets = activeMembers.filter((m) => m.leadershipRole === 'Co-Lead');
  } else if (input.targetGroup === 'domain_leads_all') {
    targets = activeMembers.filter((m) => m.leadershipRole === 'Domain Lead');
  } else if (input.targetGroup === 'executives_all') {
    targets = activeMembers.filter((m) => m.leadershipRole === 'Executive Member');
  } else if (input.selectedMemberIds?.length) {
    const selectedSet = new Set(input.selectedMemberIds);
    targets = activeMembers.filter((m) => selectedSet.has(m.id));
  }

  const state = await loadSupabaseBuildXState(actor);
  const res = await dispatchPersonalizedEmailItems(
    targets.map((m) => ({
      recipientName: m.name,
      recipientEmail: m.email,
      subject: input.subject.trim(),
      text: input.body.trim(),
    })),
    state.settings.email,
  );

  const supabase = await createSupabaseServerClient();
  if (targets.length > 0) {
    await enqueueEmailOutboxRows(
      supabase,
      targets.map((m, idx) => {
        const isSent = res.outcomes[idx]?.status === 'Sent';
        return {
          toEmail: m.email,
          subject: input.subject.trim(),
          textBody: input.body.trim(),
          status: isSent ? 'sent' : 'queued',
          sentAt: isSent ? new Date().toISOString() : null,
          createdBy: actor.id,
          payload: { organization_id: bundle.organization.id, target_group: input.targetGroup },
        };
      }),
    );
  }

  const sentCount = res.outcomes.filter((o) => o.status === 'Sent').length;
  const failedCount = res.outcomes.filter((o) => o.status === 'Failed').length;

  return {
    batchId: crypto.randomUUID(),
    totalRecipients: targets.length,
    sentCount,
    failedCount,
    deliveryMode: res.deliveryMode,
    note: res.note,
  };
}
