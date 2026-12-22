import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireAuth } from '@/lib/api-guard';
import { getPublicBuildXState } from '@/lib/server-store';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(req, {
    requireOrigin: true,
    allowedRoles: ['super_admin', 'admin', 'principal', 'hod'],
  });
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;
  const { release } = (await req.json().catch(() => ({}))) as { release?: boolean };
  const { user } = auth;

  const project = (await getPublicBuildXState(user)).projects.find((p) => p.id === id);
  if (!project) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
  if (user.role === 'hod' && user.departmentCode && project.departmentCode !== user.departmentCode) {
    return NextResponse.json({ error: 'This project is outside your department.' }, { status: 403 });
  }

  const supabase = (await createSupabaseServerClient()) as unknown as SupabaseClient;
  // A single conditional UPDATE, so two reviewers can never both win.
  let query = supabase
    .from('projects')
    .update(release ? { review_claimed_by: null } : { review_claimed_by: user.id, status: 'under_review' })
    .eq('id', id);
  if (!release) {
    query = query.is('review_claimed_by', null);
    if (user.role !== 'super_admin') {
      query = query.not('status', 'in', '(approved,rejected,published,featured,archived)');
    }
  } else if (user.role !== 'super_admin') {
    query = query.eq('review_claimed_by', user.id);
  }
  const { data, error } = await query.select('id');
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data?.length) {
    return NextResponse.json(
      { error: 'Another reviewer has this project, or it is already decided. Refresh the page.' },
      { status: 409 },
    );
  }
  return NextResponse.json({ state: await getPublicBuildXState(user) });
}
