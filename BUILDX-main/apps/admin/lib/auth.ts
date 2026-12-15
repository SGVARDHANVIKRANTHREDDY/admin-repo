import type { NextRequest } from 'next/server';
import {
  createOrLinkOrganizationLeadProfileInSupabase,
  listSupabaseActiveAssignees,
  listSupabaseAllProfiles,
  listSupabaseAssignableEventCoordinators,
  resolveSupabaseSession,
} from '@/lib/supabase/auth';
import type { UserAccount } from '@/types/buildx';

export async function listActiveAssignees(): Promise<UserAccount[]> {
  return listSupabaseActiveAssignees();
}

export async function listAllUsersPublic(): Promise<UserAccount[]> {
  return listSupabaseAllProfiles();
}

export function verifyRequestOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const forwardedHost = req.headers.get('x-forwarded-host');
  const host = forwardedHost || req.headers.get('host');
  if (!host) return true;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export async function listAssignableEventCoordinators(): Promise<UserAccount[]> {
  return listSupabaseAssignableEventCoordinators();
}

export async function createOrLinkOrganizationLeadUser(input: {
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
  return createOrLinkOrganizationLeadProfileInSupabase(input);
}

/**
 * Authoritative async session resolver backed strictly by Supabase Auth + `public.profiles`.
 */
export async function resolveCurrentSession(): Promise<{
  authState?: 'authenticated' | 'signed_out' | 'missing_profile' | 'inactive_profile';
  signedOut: boolean;
  user: UserAccount | null;
  authEmail?: string;
}> {
  return resolveSupabaseSession();
}

export async function readSessionFromRequestAsync(_req: NextRequest): Promise<{
  authState?: 'authenticated' | 'signed_out' | 'missing_profile' | 'inactive_profile';
  signedOut: boolean;
  user: UserAccount | null;
  authEmail?: string;
}> {
  void _req;
  return resolveSupabaseSession();
}
