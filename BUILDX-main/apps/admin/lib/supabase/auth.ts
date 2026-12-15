import 'server-only';

import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import type { Tables } from '@buildx/db/types';
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from '@/lib/supabase/server';
import { hasSupabaseAdminEnv, SupabaseConfigError } from '@/lib/supabase/env';
import {
  hasEmailPasswordIdentity,
  isVerifiedAuthEmail,
} from '@/lib/supabase/auth-helpers';
import type { RoleId, UserAccount } from '@/types/buildx';

export { hasEmailPasswordIdentity, isVerifiedAuthEmail };

type ProfileRow = Tables<'profiles'>;
type StudentRegistryRow = Tables<'student_registry'>;
type DepartmentRow = Tables<'departments'>;

export type AuthSessionState =
  | 'authenticated'
  | 'signed_out'
  | 'missing_profile'
  | 'inactive_profile';

export interface ResolvedSupabaseSession {
  authState: AuthSessionState;
  signedOut: boolean;
  user: UserAccount | null;
  authEmail?: string;
}

const ROLE_PRIORITY: Record<RoleId, number> = {
  super_admin: 7,
  admin: 6,
  principal: 5,
  hod: 4,
  organization_lead: 3,
  domain_lead: 2,
  student: 1,
};

export function normalizeDbRole(role: string | null | undefined): RoleId {
  switch (role) {
    case 'super_admin':
      return 'super_admin';
    case 'admin':
    case 'buildx_admin':
    case 'reviewer':
      return 'admin';
    case 'principal':
      return 'principal';
    case 'hod':
    case 'faculty_mentor':
      return 'hod';
    case 'organization_lead':
    case 'club_lead':
      return 'organization_lead';
    case 'domain_lead':
      return 'domain_lead';
    default:
      return 'student';
  }
}

export function pickHighestRole(roles: string[]): RoleId {
  if (roles.length === 0) return 'student';
  return roles
    .map((r) => normalizeDbRole(r))
    .sort((a, b) => ROLE_PRIORITY[b] - ROLE_PRIORITY[a])[0];
}

function mapBuildXProfileToUserAccount(input: {
  profile: ProfileRow;
  role: RoleId;
  email?: string | null;
  departmentCode?: string | null;
  active?: boolean;
  hasPassword?: boolean;
}): UserAccount {
  const { profile, role } = input;
  return {
    id: profile.id,
    name: profile.full_name?.trim() || input.email?.trim() || profile.roll_number || 'BuildX User',
    email: input.email?.trim() || '',
    role,
    title: profile.headline ?? undefined,
    departmentCode: input.departmentCode ?? undefined,
    departmentScopes: input.departmentCode ? [input.departmentCode] : [],
    studentId: profile.roll_number ?? undefined,
    phone: profile.phone_number ?? undefined,
    active: input.active ?? true,
    hasPassword: input.hasPassword ?? true,
    createdAt: profile.created_at,
  };
}

export async function findSupabaseAuthUserByEmail(
  email: string,
): Promise<SupabaseAuthUser | null> {
  if (!hasSupabaseAdminEnv()) return null;
  const admin = createSupabaseAdminClient();
  const target = email.trim().toLowerCase();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error || !data?.users) return null;
    const found = data.users.find((u) => u.email?.trim().toLowerCase() === target);
    if (found) return found;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

export async function resolveProfileForAuthUser(
  authUser: SupabaseAuthUser,
  options?: { usedPasswordLogin?: boolean },
): Promise<ResolvedSupabaseSession> {
  const supabase = await createSupabaseServerClient();
  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', authUser.id),
  ]);

  if (!profile) {
    return {
      authState: 'missing_profile',
      signedOut: true,
      user: null,
      authEmail: authUser.email ?? undefined,
    };
  }

  let registry: StudentRegistryRow | null = null;
  let departmentCode: string | null = null;
  if (profile.student_registry_id) {
    const { data: reg } = await supabase
      .from('student_registry')
      .select('*')
      .eq('id', profile.student_registry_id)
      .maybeSingle();
    registry = reg;
  } else if (profile.roll_number) {
    const { data: reg } = await supabase
      .from('student_registry')
      .select('*')
      .eq('roll_number', profile.roll_number)
      .maybeSingle();
    registry = reg;
  }

  if (registry?.department_id) {
    const { data: dept } = await supabase
      .from('departments')
      .select('department_code')
      .eq('id', registry.department_id)
      .maybeSingle();
    departmentCode = dept?.department_code ?? null;
  }

  if (registry && !registry.is_active) {
    return {
      authState: 'inactive_profile',
      signedOut: true,
      user: null,
      authEmail: authUser.email ?? registry.college_email,
    };
  }

  const role = pickHighestRole((roleRows ?? []).map((r) => r.role));
  const hasPassword = Boolean(options?.usedPasswordLogin) || hasEmailPasswordIdentity(authUser);

  return {
    authState: 'authenticated',
    signedOut: false,
    user: mapBuildXProfileToUserAccount({
      profile,
      role,
      email: authUser.email ?? registry?.college_email ?? '',
      departmentCode,
      active: registry ? registry.is_active : true,
      hasPassword,
    }),
  };
}

/**
 * Authoritative async session resolver backed by Supabase Auth + `public.profiles` + `public.user_roles`.
 */
export async function resolveSupabaseSession(): Promise<ResolvedSupabaseSession> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      return { authState: 'signed_out', signedOut: true, user: null };
    }

    return resolveProfileForAuthUser(authData.user);
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      throw err;
    }
    return { authState: 'signed_out', signedOut: true, user: null };
  }
}

export async function signInWithSupabasePassword(
  identifier: string,
  password: string,
): Promise<{
  ok: boolean;
  user?: UserAccount;
  error?: string;
  authState?: AuthSessionState;
  authEmail?: string;
  requiresPasswordReset?: boolean;
}> {
  const cleanIdentifier = identifier.trim();
  if (!cleanIdentifier || !password) {
    return { ok: false, error: 'Email and password are required.' };
  }

  const supabase = await createSupabaseServerClient();
  let emailToUse = cleanIdentifier;
  if (!cleanIdentifier.includes('@')) {
    const client = hasSupabaseAdminEnv() ? createSupabaseAdminClient() : supabase;
    const { data: byRoll } = await client
      .from('student_registry')
      .select('college_email')
      .ilike('roll_number', cleanIdentifier)
      .maybeSingle();
    if (byRoll?.college_email) {
      emailToUse = byRoll.college_email;
    }
  }

  if (!emailToUse.includes('@')) {
    return {
      ok: false,
      error: 'Please enter the institutional email address associated with your account.',
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailToUse.toLowerCase(),
    password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      error:
        error?.message ||
        'Invalid login credentials. Use your Supabase Auth password or trigger a password reset.',
      requiresPasswordReset: true,
    };
  }

  const resolved = await resolveProfileForAuthUser(data.user, {
    usedPasswordLogin: true,
  });
  if (resolved.signedOut || !resolved.user) {
    await supabase.auth.signOut();
    return {
      ok: false,
      authState: resolved.authState,
      authEmail: resolved.authEmail ?? data.user.email ?? emailToUse.toLowerCase(),
      error:
        resolved.authState === 'inactive_profile'
          ? 'Your BuildX account has been deactivated or suspended. Contact a Super Admin.'
          : 'Your Supabase Auth user is verified, but no BuildX profile has been provisioned yet.',
    };
  }

  return { ok: true, authState: 'authenticated', user: resolved.user };
}

export async function signOutSupabaseSession(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}

export async function updateSupabaseUserPassword(
  newPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();
  const { data: current } = await supabase.auth.getUser();
  if (!current.user) {
    return { ok: false, error: 'Authentication required.' };
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function requestSupabasePasswordResetEmail(
  email: string,
  redirectTo?: string,
): Promise<{ ok: boolean; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Enter a valid email address.' };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo,
  });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

async function listHydratedUserAccounts(roleFilter?: RoleId[]): Promise<UserAccount[]> {
  const client = hasSupabaseAdminEnv()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();

  const [profilesRes, rolesRes, registryRes, deptsRes] = await Promise.all([
    client.from('profiles').select('*').order('full_name', { ascending: true }),
    client.from('user_roles').select('user_id, role'),
    client.from('student_registry').select('*'),
    client.from('departments').select('id, department_code, department_name'),
  ]);

  const roleMap = new Map<string, string[]>();
  for (const r of rolesRes.data ?? []) {
    const list = roleMap.get(r.user_id) ?? [];
    list.push(r.role);
    roleMap.set(r.user_id, list);
  }

  const deptById = new Map<string, DepartmentRow>();
  for (const d of (deptsRes.data ?? []) as DepartmentRow[]) {
    deptById.set(d.id, d);
  }

  const regById = new Map<string, StudentRegistryRow>();
  const regByRoll = new Map<string, StudentRegistryRow>();
  for (const reg of (registryRes.data ?? []) as StudentRegistryRow[]) {
    regById.set(reg.id, reg);
    regByRoll.set(reg.roll_number.toLowerCase(), reg);
  }

  const emailByAuthId = new Map<string, string>();
  if (hasSupabaseAdminEnv()) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of data?.users ?? []) {
      if (u.email) emailByAuthId.set(u.id, u.email);
    }
  }

  const accounts = ((profilesRes.data ?? []) as ProfileRow[]).map((profile) => {
    const role = pickHighestRole(roleMap.get(profile.id) ?? []);
    const reg =
      (profile.student_registry_id ? regById.get(profile.student_registry_id) : undefined) ??
      (profile.roll_number ? regByRoll.get(profile.roll_number.toLowerCase()) : undefined);
    const deptCode = reg?.department_id ? deptById.get(reg.department_id)?.department_code : null;
    const email = emailByAuthId.get(profile.id) ?? reg?.college_email ?? '';
    return mapBuildXProfileToUserAccount({
      profile,
      role,
      email,
      departmentCode: deptCode,
      active: reg ? reg.is_active : true,
      hasPassword: true,
    });
  });

  if (!roleFilter || roleFilter.length === 0) return accounts;
  return accounts.filter((acc) => roleFilter.includes(acc.role));
}

export async function listSupabaseActiveAssignees(): Promise<UserAccount[]> {
  return listHydratedUserAccounts(['super_admin', 'admin']);
}

export async function listSupabaseAllProfiles(): Promise<UserAccount[]> {
  return listHydratedUserAccounts();
}

export async function listSupabaseAssignableEventCoordinators(): Promise<UserAccount[]> {
  return listHydratedUserAccounts([
    'super_admin',
    'admin',
    'organization_lead',
    'domain_lead',
    'hod',
  ]);
}

export async function createOrLinkOrganizationLeadProfileInSupabase(input: {
  name: string;
  email: string;
  role: 'organization_lead' | 'domain_lead';
  title: string;
  organizationId: string;
  organizationName: string;
  domainId?: string;
  domainName?: string;
  departmentCode?: string;
  studentId?: string;
  phone?: string;
}): Promise<UserAccount> {
  const emailLower = input.email.trim().toLowerCase();
  const authUser = await findSupabaseAuthUserByEmail(emailLower);
  if (!authUser) {
    throw new Error(
      `No Supabase Auth account exists for ${emailLower}. Invite or register the user first.`,
    );
  }

  const writer = hasSupabaseAdminEnv()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();

  const { data: updated, error } = await writer
    .from('profiles')
    .upsert({
      id: authUser.id,
      full_name: input.name.trim(),
      headline: input.title.trim(),
      roll_number: input.studentId?.trim() || null,
      phone_number: input.phone?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error || !updated) {
    throw new Error(error?.message || 'Failed to update organization lead profile.');
  }

  const dbRole = input.role === 'organization_lead' ? 'club_lead' : 'club_lead';
  await writer.from('user_roles').insert({ user_id: authUser.id, role: dbRole }).select().maybeSingle();

  return mapBuildXProfileToUserAccount({
    profile: updated,
    role: input.role,
    email: emailLower,
    departmentCode: input.departmentCode ?? null,
    active: true,
    hasPassword: hasEmailPasswordIdentity(authUser),
  });
}

export async function inviteUserViaSupabaseAuth(input: {
  profileId: string;
  email: string;
  name: string;
  role: RoleId;
  departmentCode?: string;
  organizationId?: string;
  organizationName?: string;
  domainId?: string;
  domainName?: string;
  redirectTo?: string;
}): Promise<{ invited: boolean; authUserId?: string; resetLinkGenerated?: boolean; error?: string }> {
  if (!hasSupabaseAdminEnv()) {
    return {
      invited: false,
      error: 'SUPABASE_SECRET_KEY is required to send Supabase Auth email invitations.',
    };
  }

  const cleanEmail = input.email.trim().toLowerCase();
  const admin = createSupabaseAdminClient();
  const existingAuthUser = await findSupabaseAuthUserByEmail(cleanEmail);
  let authUserId = existingAuthUser?.id;
  let resetLinkGenerated = false;

  if (!existingAuthUser) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(cleanEmail, {
      data: {
        full_name: input.name,
        role: input.role,
      },
      redirectTo: input.redirectTo,
    });
    if (error) {
      return { invited: false, error: error.message };
    }
    authUserId = data.user?.id;
  } else {
    const { error: recErr } = await admin.auth.admin.generateLink({
      type: 'recovery',
      email: cleanEmail,
      options: input.redirectTo ? { redirectTo: input.redirectTo } : undefined,
    });
    if (!recErr) resetLinkGenerated = true;
  }

  if (authUserId) {
    await admin.from('profiles').upsert({
      id: authUserId,
      full_name: input.name,
      updated_at: new Date().toISOString(),
    });
    const dbRole =
      input.role === 'admin'
        ? 'buildx_admin'
        : input.role === 'organization_lead'
          ? 'club_lead'
          : input.role;
    await admin.from('user_roles').insert({ user_id: authUserId, role: dbRole }).select().maybeSingle();
  }

  return {
    invited: true,
    authUserId,
    resetLinkGenerated,
  };
}

export async function provisionAccountInSupabase(
  input: {
    name: string;
    email: string;
    role: RoleId;
    title?: string;
    departmentCode?: string;
    departmentScopes?: string[];
    organizationId?: string;
    organizationName?: string;
    domainId?: string;
    domainName?: string;
    studentId?: string;
    phone?: string;
    active?: boolean;
    sendInvite?: boolean;
    redirectTo?: string;
  },
  actor: UserAccount,
): Promise<{ account: UserAccount; invited: boolean; inviteNote: string }> {
  if (actor.role !== 'super_admin' && !(actor.role === 'admin' && input.role === 'student')) {
    throw new Error('Only Super Admin accounts can provision institutional staff accounts.');
  }

  const emailLower = input.email.trim().toLowerCase();
  if (!emailLower || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
    throw new Error('A valid institutional email address is required.');
  }
  if (!input.name.trim()) {
    throw new Error('Account holder name is required.');
  }
  if (!hasSupabaseAdminEnv()) {
    throw new Error('SUPABASE_SECRET_KEY is required to provision Auth users.');
  }

  const admin = createSupabaseAdminClient();
  let invited = false;
  let inviteNote = 'Profile saved.';
  let authUser = await findSupabaseAuthUserByEmail(emailLower);

  if (!authUser) {
    if (input.sendInvite !== false) {
      const inv = await inviteUserViaSupabaseAuth({
        profileId: '',
        email: emailLower,
        name: input.name.trim(),
        role: input.role,
        departmentCode: input.departmentCode,
        redirectTo: input.redirectTo,
      });
      invited = inv.invited;
      inviteNote = inv.invited
        ? 'Supabase Auth invitation dispatched.'
        : inv.error ?? 'Invitation pending.';
      authUser = await findSupabaseAuthUserByEmail(emailLower);
    }
    if (!authUser) {
      const { data: createdAuth, error: createAuthErr } = await admin.auth.admin.createUser({
        email: emailLower,
        email_confirm: false,
        user_metadata: { full_name: input.name.trim() },
      });
      if (createAuthErr || !createdAuth.user) {
        throw new Error(createAuthErr?.message || 'Failed to create Auth user.');
      }
      authUser = createdAuth.user;
    }
  }

  const { data: savedProfile, error: profErr } = await admin
    .from('profiles')
    .upsert({
      id: authUser.id,
      full_name: input.name.trim(),
      headline: input.title?.trim() || null,
      roll_number: input.studentId?.trim() || null,
      phone_number: input.phone?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (profErr || !savedProfile) {
    throw new Error(profErr?.message || 'Failed to persist profile.');
  }

  const dbRole =
    input.role === 'admin'
      ? 'buildx_admin'
      : input.role === 'organization_lead'
        ? 'club_lead'
        : input.role;
  await admin.from('user_roles').delete().eq('user_id', authUser.id);
  await admin.from('user_roles').insert({ user_id: authUser.id, role: dbRole });

  return {
    account: mapBuildXProfileToUserAccount({
      profile: savedProfile,
      role: input.role,
      email: emailLower,
      departmentCode: input.departmentCode ?? null,
      active: input.active !== false,
      hasPassword: hasEmailPasswordIdentity(authUser),
    }),
    invited,
    inviteNote,
  };
}

export async function updateAccountLifecycleInSupabase(
  profileId: string,
  input: {
    action?: 'toggle_active' | 'set_active' | 'send_invite' | 'send_password_reset' | 'patch';
    active?: boolean;
    role?: RoleId;
    name?: string;
    title?: string;
    departmentCode?: string | null;
    phone?: string | null;
    redirectTo?: string;
  },
  actor: UserAccount,
): Promise<{ account: UserAccount; note: string }> {
  if (!hasSupabaseAdminEnv()) {
    throw new Error('SUPABASE_SECRET_KEY is required to modify user accounts.');
  }
  const admin = createSupabaseAdminClient();
  const [{ data: target }, { data: roleRows }, { data: authLookup }] = await Promise.all([
    admin.from('profiles').select('*').eq('id', profileId).maybeSingle(),
    admin.from('user_roles').select('role').eq('user_id', profileId),
    admin.auth.admin.getUserById(profileId),
  ]);
  if (!target) {
    throw new Error('Target user profile not found.');
  }

  const currentRole = pickHighestRole((roleRows ?? []).map((r) => r.role));
  if (actor.role !== 'super_admin' && !(actor.role === 'admin' && currentRole === 'student')) {
    throw new Error('Only Super Admin accounts can modify institutional staff accounts.');
  }

  const email = authLookup.user?.email ?? '';
  if (input.action === 'send_password_reset') {
    if (!email) throw new Error('User email not found.');
    const res = await requestSupabasePasswordResetEmail(email, input.redirectTo);
    if (!res.ok) throw new Error(res.error ?? 'Failed to send password reset email.');
    return {
      account: mapBuildXProfileToUserAccount({ profile: target, role: currentRole, email }),
      note: `Password reset email triggered for ${email}.`,
    };
  }

  if (input.action === 'send_invite') {
    if (!email) throw new Error('User email not found.');
    const inv = await inviteUserViaSupabaseAuth({
      profileId: target.id,
      email,
      name: target.full_name ?? email,
      role: currentRole,
      redirectTo: input.redirectTo,
    });
    if (!inv.invited) throw new Error(inv.error ?? 'Failed to dispatch invitation.');
    return {
      account: mapBuildXProfileToUserAccount({ profile: target, role: currentRole, email }),
      note: inv.resetLinkGenerated
        ? 'Auth account already existed; generated recovery flow.'
        : 'Supabase Auth invitation sent.',
    };
  }

  const nextRole = input.role ?? currentRole;
  const { data: updated, error } = await admin
    .from('profiles')
    .update({
      full_name: input.name !== undefined && input.name.trim() ? input.name.trim() : target.full_name,
      headline: input.title !== undefined ? input.title.trim() || null : target.headline,
      phone_number: input.phone !== undefined ? input.phone : target.phone_number,
      updated_at: new Date().toISOString(),
    })
    .eq('id', target.id)
    .select('*')
    .single();
  if (error || !updated) {
    throw new Error(error?.message || 'Failed to update profile.');
  }

  if (input.role && input.role !== currentRole) {
    const dbRole =
      input.role === 'admin'
        ? 'buildx_admin'
        : input.role === 'organization_lead'
          ? 'club_lead'
          : input.role;
    await admin.from('user_roles').delete().eq('user_id', target.id);
    await admin.from('user_roles').insert({ user_id: target.id, role: dbRole });
  }

  if (input.active !== undefined) {
    await admin.auth.admin
      .updateUserById(target.id, {
        ban_duration: input.active ? 'none' : '876000h',
      })
      .catch(() => undefined);
  }

  return {
    account: mapBuildXProfileToUserAccount({
      profile: updated,
      role: nextRole,
      email,
      active: input.active ?? true,
    }),
    note: 'Account updated.',
  };
}
