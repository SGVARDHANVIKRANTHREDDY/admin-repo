import type { User as SupabaseAuthUser } from '@supabase/supabase-js';

/**
 * Only treat an Auth user's email as verified for automatic profile linking
 * when Supabase Auth explicitly records `email_confirmed_at`.
 */
export function isVerifiedAuthEmail(authUser: SupabaseAuthUser): boolean {
  return Boolean(authUser.email && authUser.email_confirmed_at);
}

/**
 * Distinguishes email/password accounts from OAuth-only logins so OAuth
 * accounts never falsely receive `has_password = true`.
 */
export function hasEmailPasswordIdentity(authUser: SupabaseAuthUser): boolean {
  const identities = authUser.identities ?? [];
  if (identities.length > 0) {
    return identities.some((ident) => ident.provider === 'email');
  }
  const providers = Array.isArray(authUser.app_metadata?.providers)
    ? (authUser.app_metadata.providers as string[])
    : [];
  if (providers.length > 0) {
    return providers.includes('email');
  }
  return authUser.app_metadata?.provider === 'email';
}
