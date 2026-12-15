import { NextRequest, NextResponse } from 'next/server';
import { readSessionFromRequestAsync, verifyRequestOrigin } from '@/lib/auth';
import { SYSTEM_ROLES } from '@/lib/config/platform';
import { userHasPermission } from '@/lib/permissions';
import { SupabaseConfigError } from '@/lib/supabase/env';
import type { PermissionScope, RoleId, UserAccount } from '@/types/buildx';

const DEFAULT_ADMIN_ROLES: RoleId[] = ['super_admin', 'admin'];

export async function guardMutation(
  req: NextRequest,
  options?: { allowedRoles?: RoleId[]; requiredPermission?: PermissionScope },
): Promise<NextResponse | null> {
  const auth = await requireAuth(req, {
    requireOrigin: true,
    allowedRoles: options?.allowedRoles ?? DEFAULT_ADMIN_ROLES,
    requiredPermission: options?.requiredPermission,
  });
  return auth.errorResponse;
}

export async function guardRead(
  req: NextRequest,
  options?: { allowedRoles?: RoleId[]; requiredPermission?: PermissionScope },
): Promise<NextResponse | null> {
  const auth = await requireAuth(req, {
    allowedRoles: options?.allowedRoles ?? DEFAULT_ADMIN_ROLES,
    requiredPermission: options?.requiredPermission,
  });
  return auth.errorResponse;
}

export async function requireAuth(
  req: NextRequest,
  options?: {
    requireOrigin?: boolean;
    allowedRoles?: RoleId[];
    requiredPermission?: PermissionScope;
  },
): Promise<{ user: UserAccount; errorResponse: null } | { user: null; errorResponse: NextResponse }> {
  if (options?.requireOrigin && !verifyRequestOrigin(req)) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 }),
    };
  }

  let session: Awaited<ReturnType<typeof readSessionFromRequestAsync>>;
  try {
    session = await readSessionFromRequestAsync(req);
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          { error: err.message, missingVars: err.missingVars, backendMode: 'supabase' },
          { status: 503 },
        ),
      };
    }
    throw err;
  }
  if (session.signedOut || !session.user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    };
  }

  if (options?.allowedRoles && !options.allowedRoles.includes(session.user.role)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'You do not have permission to perform this action.' },
        { status: 403 },
      ),
    };
  }

  if (
    options?.requiredPermission &&
    session.user.role !== 'super_admin' &&
    !userHasPermission(SYSTEM_ROLES, session.user, options.requiredPermission)
  ) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Insufficient role permissions for this operation.' },
        { status: 403 },
      ),
    };
  }

  return { user: session.user, errorResponse: null };
}

export async function requireStaffAuth(
  req: NextRequest,
  options?: { requireOrigin?: boolean; allowedRoles?: RoleId[] },
) {
  return requireAuth(req, {
    requireOrigin: options?.requireOrigin,
    allowedRoles: options?.allowedRoles ?? ['super_admin', 'admin', 'principal', 'hod'],
  });
}
