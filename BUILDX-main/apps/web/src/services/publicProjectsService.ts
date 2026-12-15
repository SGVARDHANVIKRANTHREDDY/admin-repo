import { publicSupabase } from "../lib/supabase";
import type { Project } from "../types";

export type PublicFaq = {
  question: string;
  answer: string;
};

type PublicProjectRow = {
  id: string;
  title: string;
  description: string;
  submission_type: string;
  category: string | null;
  technologies: string[];
  github_url: string | null;
  demo_url: string | null;
  submitted_at: string;
  updated_at: string;
  published_at: string | null;
};

function mapProject(row: PublicProjectRow): Project {
  const submissionType = row.submission_type.toLowerCase();
  return {
    id: row.id,
    title: row.title,
    shortDesc: row.description,
    description: row.description,
    submissionType: row.submission_type,
    category: row.category,
    tags: row.technologies,
    status: "Verified",
    verified: true,
    teamType:
      submissionType === "team"
        ? "Team"
        : submissionType === "individual"
          ? "Individual"
          : undefined,
    images: [],
    githubUrl: row.github_url ?? "",
    deployedUrl: row.demo_url ?? "",
    uploadedAt: row.published_at ?? row.submitted_at,
    lastUpdated: row.updated_at,
  };
}

export async function fetchPublicProjects(signal?: AbortSignal): Promise<Project[]> {
  const supabase = publicSupabase;
  if (!supabase) {
    throw new Error("Public project data is not configured.");
  }
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  const query = supabase
    .from("projects")
    .select(
      "id, title, description, submission_type, category, technologies, github_url, demo_url, submitted_at, updated_at, published_at",
    )
    .eq("status", "approved")
    .not("published_at", "is", null)
    .order("published_at", { ascending: false });

  let timeoutId: number | undefined;
  let abortHandler: (() => void) | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = window.setTimeout(
        () => reject(new Error("Loading approved projects timed out.")),
        15_000,
      );
      abortHandler = () => reject(new DOMException("Aborted", "AbortError"));
      signal?.addEventListener("abort", abortHandler, { once: true });
    });
    const { data, error } = await Promise.race([query, timeout]);

    if (error) {
      throw new Error(`Could not load approved projects: ${error.message}`);
    }
    if (!Array.isArray(data)) {
      throw new Error("The project service returned an unexpected response.");
    }

    return (data as PublicProjectRow[]).map(mapProject);
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    if (abortHandler) signal?.removeEventListener("abort", abortHandler);
  }
}

export async function fetchPublicFaqs(): Promise<PublicFaq[]> {
  throw new Error("Public FAQs are unavailable because production has no FAQs table.");
}

export const loadPublicProjects = fetchPublicProjects;
