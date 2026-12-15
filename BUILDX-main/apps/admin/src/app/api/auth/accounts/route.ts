import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { readSessionFromRequestAsync } from '@/lib/auth';
import { sanitizeUserAccountForViewer } from '@/lib/privacy';
import {
  listSupabaseActiveAssignees,
  listSupabaseAllProfiles,
  provisionAccountInSupabase,
  updateAccountLifecycleInSupabase,
} from '@/lib/supabase/auth';
import type { RoleId } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = await readSessionFromRequestAsync(req);
  const mode = req.nextUrl.searchParams.get('mode') ?? 'assignees';

  // Public unauthenticated sign-in directory enumeration is disabled in production.
  if (mode === 'signin') {
    return NextResponse.json({ accounts: [] });
  }

  if (session.signedOut || !session.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  if (session.user.role === 'student') {
    return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
  }

  if (mode === 'all') {
    const raw = await listSupabaseAllProfiles();
    const accounts = raw.map((acc) => sanitizeUserAccountForViewer(acc, session.user));
    return NextResponse.json({ accounts });
  }

  const rawAssignees = await listSupabaseActiveAssignees();
  const assignees = rawAssignees.map((acc) =>
    sanitizeUserAccountForViewer(acc, session.user),
  );
  return NextResponse.json({ assignees });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, {
    requireOrigin: true,
    allowedRoles: ['super_admin', 'admin'],
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      role?: RoleId;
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
    };

    const result = await provisionAccountInSupabase(
      {
        name: String(body.name ?? ''),
        email: String(body.email ?? ''),
        role: (body.role ?? 'student') as RoleId,
        title: body.title,
        departmentCode: body.departmentCode,
        departmentScopes: body.departmentScopes,
        organizationId: body.organizationId,
        organizationName: body.organizationName,
        domainId: body.domainId,
        domainName: body.domainName,
        studentId: body.studentId,
        phone: body.phone,
        active: body.active,
        sendInvite: body.sendInvite !== false,
        redirectTo: `${req.nextUrl.origin}/`,
      },
      auth.user,
    );

    return NextResponse.json(
      {
        account: sanitizeUserAccountForViewer(result.account, auth.user),
        invited: result.invited,
        inviteNote: result.inviteNote,
      },
      { status: 201 },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to provision account.';
    const status = /Only Super Admin/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, {
    requireOrigin: true,
    allowedRoles: ['super_admin', 'admin'],
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      id?: string;
      action?: 'toggle_active' | 'set_active' | 'send_invite' | 'send_password_reset' | 'patch';
      active?: boolean;
      role?: RoleId;
      name?: string;
      title?: string;
      departmentCode?: string | null;
      phone?: string | null;
    };

    if (!body.id?.trim()) {
      return NextResponse.json({ error: 'Profile id is required.' }, { status: 400 });
    }

    const result = await updateAccountLifecycleInSupabase(
      body.id.trim(),
      {
        action: body.action,
        active: body.active,
        role: body.role,
        name: body.name,
        title: body.title,
        departmentCode: body.departmentCode,
        phone: body.phone,
        redirectTo: `${req.nextUrl.origin}/`,
      },
      auth.user,
    );

    return NextResponse.json({
      account: sanitizeUserAccountForViewer(result.account, auth.user),
      note: result.note,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update account.';
    const status = /Only Super Admin/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
