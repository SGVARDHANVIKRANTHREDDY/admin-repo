"use server";

import { audit } from "@buildx/auth/server";
import { authActionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { createProjectSchema } from "@buildx/validators";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export const searchStudentsAction = authActionClient
  .metadata({ actionName: "project.searchStudents" })
  .inputSchema(z.object({ query: z.string().trim().min(2).max(80) }))
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("search_buildx_students", {
      search_text: parsedInput.query,
    });
    if (error) throw new AppError("INTERNAL", "Student search is currently unavailable.");
    return (data ?? []).filter((student) => student.student_id !== access.userId);
  });

export const createProjectAction = authActionClient
  .metadata({ actionName: "project.submit" })
  .inputSchema(createProjectSchema)
  .action(async ({ parsedInput, ctx: { access } }) => {
    const teammateIds = [
      ...new Set(parsedInput.memberIds.filter((memberId) => memberId !== access.userId)),
    ];
    if (parsedInput.submissionType === "individual" && teammateIds.length > 0) {
      throw new AppError("VALIDATION", "Individual submissions cannot include other students.");
    }
    if (parsedInput.submissionType === "team" && teammateIds.length === 0) {
      throw new AppError("VALIDATION", "Select at least one teammate for a team submission.");
    }
    const memberIds = [access.userId, ...teammateIds];

    const supabase = await createClient();
    const { data: projectId, error } = await supabase.rpc("submit_buildx_project", {
      p_title: parsedInput.title,
      p_description: parsedInput.description,
      p_submission_type: parsedInput.submissionType,
      p_member_ids: memberIds,
      p_leader_id: access.userId,
      p_category: parsedInput.category ?? "",
      p_technologies: parsedInput.technologies,
      p_github_url: parsedInput.githubUrl ?? "",
      p_demo_url: parsedInput.demoUrl ?? "",
      p_cover_image_path: "",
    });
    if (error) {
      throw new AppError(
        error.code === "42501" ? "FORBIDDEN" : "VALIDATION",
        error.code === "42501"
          ? "You are not allowed to submit this project."
          : "The project could not be submitted. Check the details and team members.",
      );
    }
    if (!projectId) throw new AppError("INTERNAL", "The project submission returned no record.");

    const auditRecorded = await audit({
      access,
      action: "project.submitted",
      entityType: "projects",
      entityId: projectId,
      after: { title: parsedInput.title, submission_type: parsedInput.submissionType },
    });
    revalidatePath("/projects");
    return { projectId, auditRecorded };
  });

export const respondToChangeRequestAction = authActionClient
  .metadata({ actionName: "project.respondToChangeRequest" })
  .inputSchema(
    z.object({
      requestId: z.uuid(),
      message: z.string().trim().min(1).max(5000),
    }),
  )
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const { data: responseId, error } = await supabase.rpc("respond_to_project_change_request", {
      p_request_id: parsedInput.requestId,
      p_response_text: parsedInput.message,
      p_attachment_paths: [],
    });
    if (error) {
      throw new AppError(
        error.code === "42501" ? "FORBIDDEN" : "VALIDATION",
        error.code === "42501"
          ? "Only the project submitter can respond to this request."
          : "The response could not be submitted.",
      );
    }
    await audit({
      access,
      action: "project.change_request_response",
      entityType: "project_change_requests",
      entityId: parsedInput.requestId,
    });
    revalidatePath("/projects");
    return { responseId };
  });
