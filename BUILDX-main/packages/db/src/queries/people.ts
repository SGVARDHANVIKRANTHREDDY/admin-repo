import type { SupabaseClient } from "@supabase/supabase-js";
import { type TableParams, tableRange } from "@buildx/utils";
import type { Database, Tables } from "../database.types";

type Client = SupabaseClient<Database>;

export async function getProfile(client: Client, id: string) {
  const { data, error } = await client.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveStudentProfessionalLinks(
  client: Client,
  studentId: string,
  links: { platform: "github" | "linkedin" | "portfolio"; url: string | null }[],
) {
  const { data: existing, error: lookupError } = await client
    .from("student_professional_links")
    .select("id, platform")
    .eq("student_id", studentId);
  if (lookupError) throw lookupError;

  for (const link of links) {
    const matches = (existing ?? []).filter(
      (row) => row.platform.trim().toLowerCase() === link.platform,
    );
    if (link.url) {
      const current = matches[0];
      const result = current
        ? await client
            .from("student_professional_links")
            .update({ url: link.url })
            .eq("id", current.id)
            .eq("student_id", studentId)
        : await client
            .from("student_professional_links")
            .insert({ student_id: studentId, platform: link.platform, url: link.url });
      if (result.error) throw result.error;
    } else if (matches.length) {
      const { error } = await client
        .from("student_professional_links")
        .delete()
        .eq("student_id", studentId)
        .in(
          "id",
          matches.map((row) => row.id),
        );
      if (error) throw error;
    }
  }
}

export async function listDepartments(client: Client) {
  const { data, error } = await client
    .from("departments")
    .select("id, department_code, department_name")
    .order("department_code");
  if (error) throw error;
  return (data ?? []).map((department) => ({
    id: department.id,
    code: department.department_code,
    name: department.department_name,
  }));
}

export type StudentRow = Pick<
  Tables<"profiles">,
  "id" | "full_name" | "roll_number" | "created_at"
>;

const STUDENT_SORTABLE = new Set(["full_name", "roll_number", "created_at"]);

export async function listStudentsForAdmin(client: Client, params: TableParams) {
  const { data: roleRows, error: roleError } = await client
    .from("user_roles")
    .select("user_id")
    .eq("role", "student");
  if (roleError) throw roleError;

  const userIds = [...new Set((roleRows ?? []).map((row) => row.user_id))];
  if (!userIds.length) return { items: [] as StudentRow[], total: 0 };

  let query = client
    .from("profiles")
    .select("id, full_name, roll_number, created_at", { count: "exact" })
    .in("id", userIds);
  if (params.q) {
    const q = params.q.replace(/[%_,()]/g, "");
    query = query.or(`full_name.ilike.%${q}%,roll_number.ilike.%${q}%`);
  }
  const sort =
    params.sort && STUDENT_SORTABLE.has(params.sort.id)
      ? params.sort
      : { id: "created_at", desc: true };
  if (sort.id === "full_name" || sort.id === "roll_number") {
    query = query.order(sort.id, { ascending: !sort.desc });
  } else {
    query = query.order("created_at", { ascending: !sort.desc });
  }

  const [from, to] = tableRange(params);
  const { data, count, error } = await query.range(from, to);
  if (error) throw error;
  return {
    items: data ?? [],
    total: count ?? 0,
  };
}
