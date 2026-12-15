"use server";

import { audit } from "@buildx/auth/server";
import { authActionClient } from "@buildx/auth/actions";
import { saveStudentProfessionalLinks } from "@buildx/db/queries/people";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { onboardingSchema } from "@buildx/validators";
import { redirect } from "next/navigation";

export const completeOnboardingAction = authActionClient
  .metadata({ actionName: "profile.onboard" })
  .inputSchema(onboardingSchema)
  .action(async ({ parsedInput: input, ctx: { access } }) => {
    const supabase = await createClient();
    const { data: updatedProfile, error } = await supabase
      .from("profiles")
      .update({
        full_name: input.fullName,
        roll_number: input.rollNumber,
        phone_number: input.phoneNumber,
        bio: input.bio ?? null,
      })
      .eq("id", access.userId)
      .select("id")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") {
        throw new AppError("CONFLICT", "That roll number is already registered.");
      }
      throw new AppError("INTERNAL", "Your profile could not be saved. Please try again.");
    }
    if (!updatedProfile) {
      throw new AppError(
        "NOT_FOUND",
        "Your profile record is missing. Contact support before continuing.",
      );
    }

    const skills = [...new Set(input.skills.map((skill) => skill.trim()).filter(Boolean))];
    if (skills.length) {
      const { error: skillsError } = await supabase.from("student_skills").upsert(
        skills.map((skill_name) => ({ student_id: access.userId, skill_name })),
        { onConflict: "student_id,skill_name", ignoreDuplicates: true },
      );
      if (skillsError) throw new AppError("INTERNAL", "Your skills could not be saved.");
    }

    await saveStudentProfessionalLinks(supabase, access.userId, [
      { platform: "github", url: input.githubUrl ?? null },
      { platform: "linkedin", url: input.linkedinUrl ?? null },
    ]);

    await audit({
      access,
      action: "profile.onboarded",
      entityType: "profiles",
      entityId: access.userId,
      after: { consent_accepted: true, consent_recorded_at: new Date().toISOString() },
    });
    redirect("/");
  });
