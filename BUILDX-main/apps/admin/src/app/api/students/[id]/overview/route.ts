import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireStaffAuth } from '@/lib/api-guard';
import { canViewAllContactNumbers } from '@/lib/privacy';
import { getPublicBuildXState } from '@/lib/server-store';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type Row = Record<string, unknown>;

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;

  const db = (await createSupabaseServerClient()) as unknown as SupabaseClient;
  const students = (await getPublicBuildXState(auth.user)).students;
  let student = students.find((s) => s.id === id);

  if (!student) {
    const { data: matchedProfile } = await db
      .from('profiles')
      .select('id, student_registry_id')
      .or(`id.eq.${id},student_registry_id.eq.${id}`)
      .maybeSingle();
    if (matchedProfile) {
      student = students.find(
        (s) => s.id === matchedProfile.id || s.id === matchedProfile.student_registry_id,
      );
    }
  }

  if (!student || (auth.user.role === 'hod' && student.departmentCode !== auth.user.departmentCode)) {
    return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
  }

  const { data: profile } = await db
    .from('profiles')
    .select('*')
    .or(`id.eq.${student.id},student_registry_id.eq.${student.id}`)
    .maybeSingle();
  if (!profile) return NextResponse.json({ note: 'This student has not created an account yet.' });

  const showPhone = canViewAllContactNumbers(auth.user);
  const failed: string[] = [];
  const load = async (label: string, table: string, column: string) => {
    const { data, error } = await db.from(table).select('*').eq(column, profile.id).limit(100);
    if (error) failed.push(label);
    return (data ?? []) as Row[];
  };

  const [education, skills, interests, links, certifications, achievements, owned, memberships, events, issued, organizations] =
    await Promise.all([
      load('Education', 'education_details', 'user_id'),
      load('Skills', 'student_skills', 'student_id'),
      load('Interests', 'student_interests', 'student_id'),
      load('Links', 'student_professional_links', 'student_id'),
      load('Certifications', 'student_certifications', 'student_id'),
      load('Achievements', 'student_achievements', 'student_id'),
      load('Projects', 'projects', 'submitted_by'),
      load('Projects', 'project_members', 'student_id'),
      load('Events', 'buildx_event_registrations', 'student_id'),
      load('BuildX certificates', 'buildx_certificates', 'student_id'),
      load('Organizations', 'buildx_organization_members', 'student_id'),
    ]);

  // Projects they joined as a team member, not only the ones they submitted.
  const joinedIds = memberships.map((m) => String(m.project_id)).filter((pid) => !owned.some((p) => p.id === pid));
  const joined = joinedIds.length
    ? (((await db.from('projects').select('*').in('id', joinedIds)).data ?? []) as Row[])
    : [];
  const titles = async (table: string, ids: unknown[]) => {
    if (!ids.length) return new Map<unknown, string>();
    const { data } = await db.from(table).select('*').in('id', ids);
    return new Map<unknown, string>(((data ?? []) as Row[]).map((r) => [r.id, String(r.title ?? r.name ?? '')]));
  };
  const [eventNames, orgNames] = await Promise.all([
    titles('buildx_events', events.map((e) => e.event_id)),
    titles('buildx_organizations', organizations.map((o) => o.organization_id)),
  ]);

  return NextResponse.json({
    profile: {
      headline: profile.headline ?? null,
      bio: profile.bio ?? null,
      phone: showPhone ? (profile.phone_number ?? null) : null,
      github_url: profile.github_url ?? null,
      linkedin_url: profile.linkedin_url ?? null,
    },
    education,
    skills,
    interests,
    links,
    certifications,
    achievements,
    projects: [...owned, ...joined],
    events: events.map((e) => ({ ...e, name: eventNames.get(e.event_id) })),
    certificates: issued,
    organizations: organizations.map((o) => ({ ...o, name: orgNames.get(o.organization_id) })),
    failed: [...new Set(failed)],
  });
}
