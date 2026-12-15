import { createClient } from "@buildx/db/server";

export type AdminDashboardStats = {
  students: number;
  projects: number;
  pendingReview: number;
  published: number;
  slaBreaches: null;
  supportTickets: number;
  byStatus: Record<string, number>;
  registrations: { week: string; count: number }[];
};

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const supabase = await createClient();
  const eightWeeksAgo = new Date();
  eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 56);

  const [
    { count: students, error: studentsError },
    { count: projects, error: projectsError },
    { count: pendingReview, error: pendingError },
    { count: published, error: publishedError },
    { count: supportTickets, error: ticketsError },
    { data: projectStatuses, error: statusError },
    { data: recentProfiles, error: profilesError },
  ] = await Promise.all([
    supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "student"),
    supabase.from("projects").select("id", { count: "exact", head: true }),
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "under_review"]),
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("status", "approved")
      .not("published_at", "is", null),
    supabase.from("buildx_support_tickets").select("id", { count: "exact", head: true }),
    supabase.from("projects").select("status"),
    supabase.from("profiles").select("created_at").gte("created_at", eightWeeksAgo.toISOString()),
  ]);

  const errors = [
    studentsError,
    projectsError,
    pendingError,
    publishedError,
    ticketsError,
    statusError,
    profilesError,
  ];
  const failedQuery = errors.find((error) => error !== null);
  if (failedQuery) throw new Error(`Failed to load dashboard data: ${failedQuery.message}`);

  const byStatus = (projectStatuses ?? []).reduce<Record<string, number>>((counts, row) => {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    return counts;
  }, {});
  const byWeek = (recentProfiles ?? []).reduce<Map<string, number>>((counts, profile) => {
    const date = new Date(profile.created_at);
    const monday = new Date(date);
    monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    const week = monday.toISOString().slice(0, 10);
    counts.set(week, (counts.get(week) ?? 0) + 1);
    return counts;
  }, new Map());

  return {
    students: students ?? 0,
    projects: projects ?? 0,
    pendingReview: pendingReview ?? 0,
    published: published ?? 0,
    slaBreaches: null,
    supportTickets: supportTickets ?? 0,
    byStatus,
    registrations: [...byWeek.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([week, count]) => ({ week, count })),
  };
}
