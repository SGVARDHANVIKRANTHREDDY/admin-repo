export type BuildXDataBackendMode = 'supabase';

export class SupabaseConfigError extends Error {
  public readonly missingVars: string[];

  constructor(message: string, missingVars: string[] = []) {
    super(message);
    this.name = 'SupabaseConfigError';
    this.missingVars = missingVars;
  }
}

export interface SupabasePublicEnv {
  url: string;
  publishableKey: string;
}

export interface SupabaseDiagnostics {
  backendMode: BuildXDataBackendMode;
  publicConfigured: boolean;
  adminConfigured: boolean;
  missingPublicVars: string[];
  missingAdminVars: string[];
  urlHost: string | null;
}

function readPublicUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
}

function readPublishableKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    ''
  );
}

function readServiceRoleKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ''
  );
}

export function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function hasSupabasePublicEnv(): boolean {
  const url = readPublicUrl();
  const key = readPublishableKey();
  return isValidHttpUrl(url) && key.length > 0;
}

export function hasSupabaseAdminEnv(): boolean {
  if (typeof window !== 'undefined') return false;
  return hasSupabasePublicEnv() && readServiceRoleKey().length > 0;
}

export function assertSupabasePublicConfig(): SupabasePublicEnv {
  const url = readPublicUrl();
  const publishableKey = readPublishableKey();
  const missing: string[] = [];

  if (!url || !isValidHttpUrl(url)) {
    missing.push('NEXT_PUBLIC_SUPABASE_URL');
  }
  if (!publishableKey) {
    missing.push('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  }

  if (missing.length > 0) {
    throw new SupabaseConfigError(
      `Supabase public configuration is incomplete. Set ${missing.join(' and ')} in your environment (.env.local).`,
      missing,
    );
  }

  return { url, publishableKey };
}

export function assertSupabaseAdminConfig(): SupabasePublicEnv & { serviceRoleKey: string } {
  if (typeof window !== 'undefined') {
    throw new SupabaseConfigError(
      'SUPABASE_SERVICE_ROLE_KEY is server-only and must never be accessed in browser code.',
      ['SUPABASE_SERVICE_ROLE_KEY'],
    );
  }

  const publicEnv = assertSupabasePublicConfig();
  const serviceRoleKey = readServiceRoleKey();
  if (!serviceRoleKey) {
    throw new SupabaseConfigError(
      'SUPABASE_SERVICE_ROLE_KEY is missing in your server environment (.env.local).',
      ['SUPABASE_SERVICE_ROLE_KEY'],
    );
  }

  return {
    ...publicEnv,
    serviceRoleKey,
  };
}

/**
 * Returns the authoritative persistence backend ('supabase').
 * SQLite runtime fallback has been removed; missing credentials must surface
 * explicit SupabaseConfigError diagnostics.
 */
export function getDataBackendMode(): BuildXDataBackendMode {
  return 'supabase';
}

export function getSupabaseDiagnostics(): SupabaseDiagnostics {
  const url = readPublicUrl();
  const publishableKey = readPublishableKey();
  const serviceRoleKey = typeof window === 'undefined' ? readServiceRoleKey() : '';

  const missingPublicVars: string[] = [];
  if (!url || !isValidHttpUrl(url)) {
    missingPublicVars.push('NEXT_PUBLIC_SUPABASE_URL');
  }
  if (!publishableKey) {
    missingPublicVars.push('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  }

  const missingAdminVars = [...missingPublicVars];
  if (typeof window === 'undefined' && !serviceRoleKey) {
    missingAdminVars.push('SUPABASE_SERVICE_ROLE_KEY');
  }

  let urlHost: string | null = null;
  if (isValidHttpUrl(url)) {
    try {
      urlHost = new URL(url).host;
    } catch {
      urlHost = null;
    }
  }

  return {
    backendMode: getDataBackendMode(),
    publicConfigured: missingPublicVars.length === 0,
    adminConfigured: missingAdminVars.length === 0,
    missingPublicVars,
    missingAdminVars,
    urlHost,
  };
}
