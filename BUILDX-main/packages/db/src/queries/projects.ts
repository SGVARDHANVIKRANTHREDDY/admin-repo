import type { SupabaseClient } from "@supabase/supabase-js";
import { type TableParams, tableRange } from "@buildx/utils";
import type { Database, Json, ProjectStatus, Tables } from "../database.types";

type Client = SupabaseClient<Database>;

export const SHOWCASE_STATUSES: ProjectStatus[] = ["approved"];

export type ShowcaseSort = "newest";
export type ShowcaseCard = Tables<"projects">;

export async function listShowcaseProjects(
  client: Client,
  opts: {
    q?: string;
    category?: string;
    page?: number;
    perPage?: number;
  } = {},
) {
  const perPage = opts.perPage ?? 12;
  const page = Math.max(1, opts.page ?? 1);
  let query = client
    .from("projects")
    .select("*", { count: "exact" })
    .eq("status", "approved")
    .not("published_at", "is", null);

  if (opts.q) {
    const q = opts.q.replace(/[%_,()]/g, "");
    query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
  }
  if (opts.category) query = query.eq("category", opts.category);
  query = query.order("published_at", { ascending: false, nullsFirst: false });

  const [from, to] = tableRange({ page, perPage });
  const { data, count, error } = await query.range(from, to);
  if (error) throw error;
  return { items: data ?? [], total: count ?? 0, page, perPage };
}

export async function listShowcaseCategories(client: Client) {
  const { data, error } = await client
    .from("projects")
    .select("category")
    .eq("status", "approved")
    .not("published_at", "is", null)
    .not("category", "is", null)
    .order("category");
  if (error) throw error;
  return [...new Set((data ?? []).flatMap((row) => (row.category ? [row.category] : [])))];
}

export type ProjectDetail = Tables<"projects"> & {
  members: {
    id: string;
    memberRole: "leader" | "member";
  }[];
};

function isProjectMemberRole(value: string): value is "leader" | "member" {
  return value === "leader" || value === "member";
}

async function hydrateProject(client: Client, project: Tables<"projects">): Promise<ProjectDetail> {
  const { data: members, error } = await client
    .from("project_members")
    .select("student_id, member_role")
    .eq("project_id", project.id);
  if (error) throw error;
  return {
    ...project,
    members: (members ?? []).map((member) => {
      if (!isProjectMemberRole(member.member_role)) {
        throw new Error(`Unknown live project member role: ${member.member_role}`);
      }
      return { id: member.student_id, memberRole: member.member_role };
    }),
  };
}

export async function getProjectById(client: Client, id: string) {
  const { data, error } = await client.from("projects").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? hydrateProject(client, data) : null;
}

export async function listMyProjects(client: Client, userId: string) {
  const [{ data: memberships, error: membershipError }, { data: owned, error: ownedError }] =
    await Promise.all([
      client.from("project_members").select("project_id").eq("student_id", userId),
      client.from("projects").select("id").eq("submitted_by", userId),
    ]);
  if (membershipError) throw membershipError;
  if (ownedError) throw ownedError;
  const ids = [
    ...new Set([
      ...(memberships ?? []).map((row) => row.project_id),
      ...(owned ?? []).map((row) => row.id),
    ]),
  ];
  if (!ids.length) return [];

  const { data, error } = await client
    .from("projects")
    .select("id, title, description, status, updated_at, submitted_at, published_at")
    .in("id", ids)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getStatusHistory(client: Client, projectId: string) {
  const { data, error } = await client
    .from("project_review_events")
    .select("id, action, comments, created_at, previous_status, new_status, reviewer_id")
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export type ApprovalRow = {
  id: string;
  title: string;
  description: string;
  submission_type: string;
  category: string | null;
  technologies: string[];
  github_url: string | null;
  demo_url: string | null;
  status: ProjectStatus;
  submitted_at: string;
  submitter_name: string;
  submitter_roll_number: string;
  team_members: Json;
};

const APPROVAL_SORTABLE = new Set(["title", "status", "submitted_at"]);
const PROJECT_STATUSES = new Set<ProjectStatus>([
  "pending",
  "under_review",
  "changes_requested",
  "approved",
  "rejected",
]);

function isProjectStatus(value: string): value is ProjectStatus {
  return PROJECT_STATUSES.has(value as ProjectStatus);
}

export async function listProjectsForAdmin(client: Client, params: TableParams) {
  const { data, error } = await client.rpc("get_buildx_admin_projects");
  if (error) throw error;

  let rows: ApprovalRow[] = (data ?? []).map((row) => {
    if (!isProjectStatus(row.status)) {
      throw new Error(`Unknown live project status: ${row.status}`);
    }
    return {
      id: row.project_id,
      title: row.title,
      description: row.description,
      submission_type: row.submission_type,
      category: row.category,
      technologies: row.technologies,
      github_url: row.github_url,
      demo_url: row.demo_url,
      status: row.status,
      submitted_at: row.submitted_at,
      submitter_name: row.submitter_name,
      submitter_roll_number: row.submitter_roll_number,
      team_members: row.team_members,
    };
  });
  const statuses = params.filters.status as ProjectStatus[] | undefined;
  if (statuses?.length) rows = rows.filter((row) => statuses.includes(row.status));
  if (params.q) {
    const q = params.q.trim().toLocaleLowerCase();
    rows = rows.filter((row) => row.title.toLocaleLowerCase().includes(q));
  }

  const sort =
    params.sort && APPROVAL_SORTABLE.has(params.sort.id) ? params.sort.id : "submitted_at";
  rows.sort((a, b) => {
    const result =
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "status"
          ? a.status.localeCompare(b.status)
          : a.submitted_at.localeCompare(b.submitted_at);
    return params.sort?.desc === false ? result : -result;
  });

  const [from, to] = tableRange(params);
  return { items: rows.slice(from, to + 1), total: rows.length };
}
