import type { SupabaseClient } from '@supabase/supabase-js';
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
  mapHierarchyTierToLeadershipRole,
  mapLeadershipRoleToHierarchyTier,
} from '@/lib/organizations-helpers';
import {
  getOrganizationBundleFromSupabase,
  listOrganizationsFromSupabase,
  ORG_EXTENSIONS_SETTINGS_KEY,
  type OrganizationExtensionsStore,
} from '@/lib/queries/organizations';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import { appendBuildXNotificationAndAuditInSupabaseAction } from '@/lib/actions/supabase-state';
import { findSupabaseAuthUserByEmail } from '@/lib/supabase/auth';
import { hasSupabaseAdminEnv } from '@/lib/supabase/env';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
import type { Json } from '@buildx/db/types';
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

async function readOrgExtensionsStore(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<OrganizationExtensionsStore> {
  const { data } = await supabase
    .from('buildx_platform_settings')
    .select('setting_value')
    .eq('setting_key', ORG_EXTENSIONS_SETTINGS_KEY)
    .maybeSingle();
  return data?.setting_value && typeof data.setting_value === 'object' && !Array.isArray(data.setting_value)
    ? (data.setting_value as OrganizationExtensionsStore)
    : {};
}

async function writeOrgExtensionsStore(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  store: OrganizationExtensionsStore,
  actorId?: string,
): Promise<void> {
  const { error } = await supabase.from('buildx_platform_settings').upsert(
    {
      setting_key: ORG_EXTENSIONS_SETTINGS_KEY,
      setting_value: store as unknown as NonNullable<Json>,
      updated_by: actorId ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' },
  );
  if (error) throw new Error(error.message);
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

  const store = await readOrgExtensionsStore(supabase);
  await writeOrgExtensionsStore(
    supabase,
    {
      ...store,
      meta: {
        ...(store.meta ?? {}),
        [data.id]: {
          tagline: input.tagline?.trim(),
          departmentScope: input.departmentScope?.trim(),
          facultyAdvisor: input.facultyAdvisor?.trim(),
          contactEmail: input.contactEmail?.trim(),
          contactPhone: input.contactPhone?.trim(),
          location: input.location?.trim(),
          foundedYear: input.foundedYear,
          bannerUrl: input.bannerUrl?.trim(),
          bannerFileName: input.bannerFileName?.trim(),
        },
      },
    },
    actor.id,
  );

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

  const store = await readOrgExtensionsStore(supabase);
  const prevMeta = (store.meta ?? {})[existing.id] ?? {};
  await writeOrgExtensionsStore(
    supabase,
    {
      ...store,
      meta: {
        ...(store.meta ?? {}),
        [existing.id]: {
          ...prevMeta,
          ...(input.tagline !== undefined ? { tagline: input.tagline.trim() } : {}),
          ...(input.departmentScope !== undefined ? { departmentScope: input.departmentScope.trim() } : {}),
          ...(input.facultyAdvisor !== undefined ? { facultyAdvisor: input.facultyAdvisor.trim() } : {}),
          ...(input.contactEmail !== undefined ? { contactEmail: input.contactEmail.trim() } : {}),
          ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone.trim() } : {}),
          ...(input.location !== undefined ? { location: input.location.trim() } : {}),
          ...(input.foundedYear !== undefined ? { foundedYear: input.foundedYear } : {}),
          ...(input.bannerUrl !== undefined ? { bannerUrl: input.bannerUrl.trim() || undefined } : {}),
          ...(input.bannerFileName !== undefined
            ? { bannerFileName: input.bannerFileName.trim() || undefined }
            : {}),
        },
      },
    },
    actor.id,
  );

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
  const bundle = await getOrganizationBundleFromSupabase(orgId, actor);
  if (!bundle) throw new Error('Organization not found.');
  if (!canManageOrganizations(actor) && actor.organizationId !== bundle.organization.id) {
    throw new Error('Permission denied.');
  }

  const supabase = await createSupabaseServerClient();
  const store = await readOrgExtensionsStore(supabase);
  const now = new Date().toISOString();
  const domainId = crypto.randomUUID();
  const leadMember = input.leadMemberId
    ? bundle.members.find((m) => m.id === input.leadMemberId)
    : undefined;

  if (options?.asDraft) {
    const submission: OrganizationSubmission = {
      id: crypto.randomUUID(),
      organizationId: bundle.organization.id,
      organizationName: bundle.organization.name,
      submissionType: 'domain_create',
      targetEntityId: domainId,
      title: `Create domain: ${input.name.trim()}`,
      summary: input.description.trim(),
      proposedPayload: { ...input, domainId } as Record<string, unknown>,
      status: 'Pending Approval',
      submittedById: actor.id,
      submittedByName: actor.name,
      submittedAt: now,
    };
    const nextSubs = [submission, ...(store.submissions ?? [])];
    await writeOrgExtensionsStore(supabase, { ...store, submissions: nextSubs }, actor.id);
    return { submission };
  }

  const domain: OrganizationDomain = {
    id: domainId,
    organizationId: bundle.organization.id,
    name: input.name.trim(),
    description: input.description.trim(),
    status: input.status ?? 'Active',
    approvalStatus: 'Approved',
    leadMemberId: leadMember?.id,
    leadUserId: leadMember?.userId,
    leadName: leadMember?.name,
    leadEmail: leadMember?.email,
    createdAt: now,
    updatedAt: now,
  };
  const existingDomains = (store.domains ?? {})[bundle.organization.id] ?? [];
  await writeOrgExtensionsStore(
    supabase,
    {
      ...store,
      domains: {
        ...(store.domains ?? {}),
        [bundle.organization.id]: [...existingDomains, domain],
      },
    },
    actor.id,
  );
  return { domain };
}

export async function updateOrSubmitDomainInSupabaseAction(
  orgId: string,
  domainId: string,
  input: Partial<DomainUpsertInput>,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{ domain?: OrganizationDomain; submission?: OrganizationSubmission }> {
  const bundle = await getOrganizationBundleFromSupabase(orgId, actor);
  if (!bundle) throw new Error('Organization not found.');
  if (!canManageOrganizations(actor) && actor.organizationId !== bundle.organization.id) {
    throw new Error('Permission denied.');
  }

  const supabase = await createSupabaseServerClient();
  const store = await readOrgExtensionsStore(supabase);
  const existingDomains = (store.domains ?? {})[bundle.organization.id] ?? [];
  const idx = existingDomains.findIndex((d) => d.id === domainId);
  if (idx < 0) throw new Error('Organization domain not found.');
  const current = existingDomains[idx]!;
  const now = new Date().toISOString();

  if (options?.asDraft) {
    const submission: OrganizationSubmission = {
      id: crypto.randomUUID(),
      organizationId: bundle.organization.id,
      organizationName: bundle.organization.name,
      submissionType: 'domain_update',
      targetEntityId: domainId,
      title: `Update domain: ${input.name?.trim() || current.name}`,
      summary: input.description?.trim() || current.description,
      previousPayload: { ...current } as unknown as Record<string, unknown>,
      proposedPayload: { domainId, ...input } as Record<string, unknown>,
      status: 'Pending Approval',
      submittedById: actor.id,
      submittedByName: actor.name,
      submittedAt: now,
    };
    await writeOrgExtensionsStore(
      supabase,
      { ...store, submissions: [submission, ...(store.submissions ?? [])] },
      actor.id,
    );
    return { submission };
  }

  const leadMember =
    input.leadMemberId !== undefined
      ? bundle.members.find((m) => m.id === input.leadMemberId)
      : undefined;
  const updated: OrganizationDomain = {
    ...current,
    name: input.name !== undefined ? input.name.trim() : current.name,
    description: input.description !== undefined ? input.description.trim() : current.description,
    status: input.status ?? current.status,
    leadMemberId:
      input.leadMemberId !== undefined ? (leadMember?.id ?? undefined) : current.leadMemberId,
    leadName: input.leadMemberId !== undefined ? (leadMember?.name ?? undefined) : current.leadName,
    leadEmail: input.leadMemberId !== undefined ? (leadMember?.email ?? undefined) : current.leadEmail,
    updatedAt: now,
  };
  const nextDomains = [...existingDomains];
  nextDomains[idx] = updated;
  await writeOrgExtensionsStore(
    supabase,
    {
      ...store,
      domains: { ...(store.domains ?? {}), [bundle.organization.id]: nextDomains },
    },
    actor.id,
  );
  return { domain: updated };
}

async function resolveStudentProfileId(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  input: { studentId?: string; email?: string; name?: string; phone?: string },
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

  let regRow: { id: string; roll_number: string; college_email: string } | null = null;
  if (input.email?.trim()) {
    const { data: reg } = await supabase
      .from('student_registry')
      .select('id, roll_number, college_email')
      .ilike('college_email', input.email.trim())
      .maybeSingle();
    if (reg) regRow = reg;
  }
  if (!regRow && input.studentId?.trim()) {
    const { data: regByRoll } = await supabase
      .from('student_registry')
      .select('id, roll_number, college_email')
      .ilike('roll_number', input.studentId.trim())
      .maybeSingle();
    if (regByRoll) regRow = regByRoll;
  }

  if (regRow?.id) {
    const { data: prof } = await supabase
      .from('profiles')
      .select('id')
      .eq('student_registry_id', regRow.id)
      .maybeSingle();
    if (prof?.id) return prof.id;
  }

  // If the student exists in student_registry or Auth without a linked profiles row yet,
  // provision/link their profile cleanly using the Admin client so organization membership FK succeeds.
  const targetEmail = (regRow?.college_email ?? input.email ?? '').trim().toLowerCase();
  if (targetEmail && hasSupabaseAdminEnv()) {
    const adminClient = createSupabaseAdminClient();
    let authUser = await findSupabaseAuthUserByEmail(targetEmail);
    if (!authUser) {
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: targetEmail,
        email_confirm: false,
        user_metadata: {
          full_name: input.name?.trim() || targetEmail.split('@')[0] || 'BuildX Student',
        },
      });
      if (!createErr && created.user) {
        authUser = created.user;
      }
    }
    if (authUser) {
      await adminClient.from('profiles').upsert({
        id: authUser.id,
        full_name: input.name?.trim() || targetEmail.split('@')[0] || 'BuildX Student',
        roll_number: (regRow?.roll_number ?? input.studentId?.trim()) || null,
        phone_number: input.phone?.trim() || null,
        student_registry_id: regRow?.id ?? null,
        updated_at: new Date().toISOString(),
      });
      const { data: existingRole } = await adminClient
        .from('user_roles')
        .select('id')
        .eq('user_id', authUser.id)
        .limit(1)
        .maybeSingle();
      if (!existingRole) {
        await adminClient.from('user_roles').insert({ user_id: authUser.id, role: 'student' });
      }
      return authUser.id;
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
    name: input.name,
    phone: input.phone,
  });
  if (!profileId) {
    throw new Error(`No BuildX student profile found for "${input.studentId || input.email}".`);
  }

  const leadershipRole =
    input.leadershipRole ?? mapHierarchyTierToLeadershipRole(input.hierarchyTier);
  const hierarchyTier = input.hierarchyTier ?? mapLeadershipRoleToHierarchyTier(leadershipRole);
  const roleTitle =
    input.roleTitle?.trim() ||
    input.designation?.trim() ||
    leadershipRole;
  const position = leadershipRole;

  const { data: existingMember } = await supabase
    .from('buildx_organization_members')
    .select('id, membership_status')
    .eq('organization_id', org.id)
    .eq('student_id', profileId)
    .maybeSingle();

  let memberId: string;
  if (existingMember) {
    if ((existingMember.membership_status ?? '').toLowerCase() !== 'removed') {
      throw new Error('This student is already registered in this organization.');
    }
    const { error: reactivateErr } = await supabase
      .from('buildx_organization_members')
      .update({
        position,
        membership_status: (input.status ?? 'Active').toLowerCase(),
        joined_at: new Date().toISOString(),
      })
      .eq('id', existingMember.id);
    if (reactivateErr) throw new Error(reactivateErr.message);
    memberId = existingMember.id;
  } else {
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
    memberId = inserted.id;
  }

  const store = await readOrgExtensionsStore(supabase);
  await writeOrgExtensionsStore(
    supabase,
    {
      ...store,
      membersMeta: {
        ...(store.membersMeta ?? {}),
        [memberId]: {
          leadershipRole,
          hierarchyTier,
          roleTitle,
          designation: input.designation?.trim() || roleTitle,
          domainId: input.domainId?.trim() || undefined,
          linkedinUrl: input.linkedinUrl?.trim() || undefined,
          academicYear: input.academicYear,
        },
      },
    },
    actor.id,
  );

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Member Added',
    entity_table: 'buildx_organizations',
    entity_id: org.id,
    metadata: { summary: `Added ${input.name} (${leadershipRole}) to ${org.name}.` },
  });

  const bundle = await getOrganizationBundleFromSupabase(org.id, actor);
  const member = bundle?.members.find((m) => m.id === memberId);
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
  const nextLeadershipRole =
    typeof input.leadershipRole === 'string' && input.leadershipRole.trim()
      ? (input.leadershipRole.trim() as OrganizationMember['leadershipRole'])
      : undefined;
  if (nextLeadershipRole) {
    payload.position = nextLeadershipRole;
  } else if (typeof input.roleTitle === 'string' && input.roleTitle.trim()) {
    payload.position = input.roleTitle.trim();
  }
  if (typeof input.status === 'string') {
    payload.membership_status = input.status.toLowerCase();
  }

  if (Object.keys(payload).length > 0) {
    const { error } = await supabase
      .from('buildx_organization_members')
      .update(payload)
      .eq('id', memberId)
      .eq('organization_id', org.id);

    if (error) throw new Error(error.message);
  }

  const store = await readOrgExtensionsStore(supabase);
  const prevMeta = (store.membersMeta ?? {})[memberId] ?? {};
  const resolvedRole = nextLeadershipRole ?? prevMeta.leadershipRole;
  await writeOrgExtensionsStore(
    supabase,
    {
      ...store,
      membersMeta: {
        ...(store.membersMeta ?? {}),
        [memberId]: {
          ...prevMeta,
          ...(resolvedRole
            ? {
                leadershipRole: resolvedRole,
                hierarchyTier: mapLeadershipRoleToHierarchyTier(resolvedRole),
              }
            : {}),
          ...(typeof input.roleTitle === 'string' && input.roleTitle.trim()
            ? { roleTitle: input.roleTitle.trim() }
            : {}),
          ...(typeof input.designation === 'string' && input.designation.trim()
            ? { designation: input.designation.trim(), roleTitle: input.designation.trim() }
            : {}),
          ...(input.domainId !== undefined
            ? {
                domainId:
                  typeof input.domainId === 'string' && input.domainId.trim()
                    ? input.domainId.trim()
                    : undefined,
              }
            : {}),
          ...(typeof input.linkedinUrl === 'string'
            ? { linkedinUrl: input.linkedinUrl.trim() || undefined }
            : {}),
          ...(typeof input.academicYear === 'number' &&
          [1, 2, 3, 4].includes(input.academicYear)
            ? { academicYear: input.academicYear as 1 | 2 | 3 | 4 }
            : {}),
        },
      },
    },
    actor.id,
  );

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
  const supabase = await createSupabaseServerClient();
  const store = await readOrgExtensionsStore(supabase);
  const all = Array.isArray(store.submissions) ? store.submissions : [];
  return all.filter((s) => {
    if (
      (viewer.role === 'organization_lead' || viewer.role === 'domain_lead') &&
      viewer.organizationId &&
      s.organizationId !== viewer.organizationId
    ) {
      return false;
    }
    if (filters?.organizationId && s.organizationId !== filters.organizationId) return false;
    if (filters?.status && filters.status !== 'All' && s.status !== filters.status) return false;
    return true;
  });
}

export async function reviewOrganizationSubmissionInSupabaseAction(
  input: { submissionId: string; decision: 'Approved' | 'Rejected'; reason?: string },
  actor: UserAccount,
): Promise<OrganizationSubmission> {
  if (actor.role !== 'super_admin') {
    throw new Error('Only Super Admin accounts can approve or reject organization submissions.');
  }
  const supabase = await createSupabaseServerClient();
  const store = await readOrgExtensionsStore(supabase);
  const submissions = [...(store.submissions ?? [])];
  const idx = submissions.findIndex((s) => s.id === input.submissionId);
  if (idx < 0) throw new Error('Submission not found.');
  const target = submissions[idx]!;
  if (target.submittedById && target.submittedById === actor.id) {
    throw new Error('Self-approval is blocked for organization governance.');
  }
  const updated: OrganizationSubmission = {
    ...target,
    status: input.decision,
    reviewedById: actor.id,
    reviewedByName: actor.name,
    reviewedAt: new Date().toISOString(),
    rejectionReason: input.decision === 'Rejected' ? input.reason?.trim() : undefined,
  };
  submissions[idx] = updated;

  const nextStore: OrganizationExtensionsStore = { ...store, submissions };
  if (input.decision === 'Approved' && target.submissionType === 'domain_create') {
    const p = target.proposedPayload as unknown as DomainUpsertInput & { domainId?: string };
    const domain: OrganizationDomain = {
      id: p.domainId || crypto.randomUUID(),
      organizationId: target.organizationId,
      name: String(p.name || 'Domain').trim(),
      description: String(p.description || '').trim(),
      status: p.status ?? 'Active',
      approvalStatus: 'Approved',
      leadMemberId: p.leadMemberId,
      createdAt: target.submittedAt,
      updatedAt: new Date().toISOString(),
    };
    const existing = (nextStore.domains ?? {})[target.organizationId] ?? [];
    nextStore.domains = { ...(nextStore.domains ?? {}), [target.organizationId]: [...existing, domain] };
  } else if (input.decision === 'Approved' && target.submissionType === 'domain_update') {
    const p = target.proposedPayload as Partial<DomainUpsertInput> & { domainId?: string };
    const existing = [...((nextStore.domains ?? {})[target.organizationId] ?? [])];
    const dIdx = existing.findIndex((d) => d.id === (p.domainId ?? target.targetEntityId));
    if (dIdx >= 0) {
      existing[dIdx] = {
        ...existing[dIdx]!,
        ...(p.name ? { name: String(p.name).trim() } : {}),
        ...(p.description !== undefined ? { description: String(p.description).trim() } : {}),
        ...(p.status ? { status: p.status } : {}),
        updatedAt: new Date().toISOString(),
      };
      nextStore.domains = { ...(nextStore.domains ?? {}), [target.organizationId]: existing };
    }
  }

  await writeOrgExtensionsStore(supabase, nextStore, actor.id);
  return updated;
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

  const token = crypto.randomBytes(32).toString('base64url');
  const supabase = await createSupabaseServerClient();
  const { data: invRow, error } = await (supabase as unknown as SupabaseClient)
    .from('buildx_organization_invitations')
    .insert({
      organization_id: bundle.organization.id,
      invited_by: actor.id,
      invited_student_id: member.userId,
      status: 'pending',
      token_hash: hashInviteToken(token),
    })
    .select('*')
    .single();

  if (error || !invRow) throw new Error(error?.message || 'Failed to create invitation.');

  const baseOrigin = (input.baseUrl || '').replace(/\/$/, '');
  const activationUrl = `${baseOrigin}/activate/${token}`;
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

const INVITE_TTL_MS = 7 * 86400_000;

function hashInviteToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Only the signed-in person who was invited can see or accept an invitation. */
export async function inspectOrganizationInvitationTokenSupabaseAction(rawToken: string): Promise<{
  valid: boolean;
  reason?: string;
  needsSignIn?: boolean;
  invitation?: OrganizationInvitation;
}> {
  const session = await createSupabaseServerClient();
  const { data: auth } = await session.auth.getUser();
  if (!auth.user) {
    return { valid: false, needsSignIn: true, reason: 'Sign in with the invited account to continue.' };
  }

  const invalid = { valid: false, reason: 'This activation link is invalid, expired, or for another account.' };
  const token = rawToken.trim();
  if (!token) return invalid;

  const reader = (
    hasSupabaseAdminEnv() ? createSupabaseAdminClient() : session
  ) as unknown as SupabaseClient;
  const { data: row } = await reader
    .from('buildx_organization_invitations')
    .select('*')
    .eq('token_hash', hashInviteToken(token))
    .eq('invited_student_id', auth.user.id)
    .eq('status', 'pending')
    .maybeSingle();
  if (!row) return invalid;
  const expiresAt = Date.parse(row.created_at) + INVITE_TTL_MS;
  if (!(expiresAt > Date.now())) return invalid;

  const [orgRes, profRes] = await Promise.all([
    reader.from('buildx_organizations').select('name').eq('id', row.organization_id).maybeSingle(),
    reader.from('profiles').select('full_name').eq('id', auth.user.id).maybeSingle(),
  ]);

  return {
    valid: true,
    invitation: {
      id: row.id,
      organizationId: row.organization_id,
      organizationName: orgRes.data?.name,
      userId: auth.user.id,
      name: profRes.data?.full_name || 'Invited Lead',
      email: auth.user.email ?? '',
      leadershipRole: 'Executive Member',
      status: 'Pending',
      expiresAt: new Date(expiresAt).toISOString(),
      invitedByName: 'BuildX Admin',
      createdAt: row.created_at,
    },
  };
}

/** Grants the lead role once. Never creates accounts or touches passwords. */
export async function activateOrganizationLeadAccountInSupabaseAction(input: {
  token: string;
}): Promise<{ invitation: OrganizationInvitation }> {
  const check = await inspectOrganizationInvitationTokenSupabaseAction(input.token);
  const inv = check.invitation;
  if (!check.valid || !inv?.userId) throw new Error(check.reason ?? 'Invalid invitation link.');
  if (!hasSupabaseAdminEnv()) {
    throw new Error(
      'Server admin key (SUPABASE_SECRET_KEY) is required to assign organization lead roles.',
    );
  }

  const admin = createSupabaseAdminClient() as unknown as SupabaseClient;
  const acceptedAt = new Date().toISOString();
  // Claim first, so the same link cannot be used twice.
  const { data: claimed, error: claimError } = await admin
    .from('buildx_organization_invitations')
    .update({ status: 'accepted', responded_at: acceptedAt })
    .eq('id', inv.id)
    .eq('status', 'pending')
    .select('id');
  if (claimError || !claimed?.length) throw new Error('This invitation has already been used.');

  const { error } = await admin
    .from('user_roles')
    .upsert({ user_id: inv.userId, role: 'club_lead' }, { onConflict: 'user_id,role', ignoreDuplicates: true });
  if (error) {
    await admin.from('buildx_organization_invitations').update({ status: 'pending', responded_at: null }).eq('id', inv.id);
    throw new Error('Could not activate the role. Please try again.');
  }

  return { invitation: { ...inv, status: 'Accepted', acceptedAt } };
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
