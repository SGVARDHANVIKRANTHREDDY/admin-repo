"use server";

import { authActionClient } from "@buildx/auth/actions";
import { saveStudentProfessionalLinks } from "@buildx/db/queries/people";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const optionalUrl = z
  .union([z.literal(""), z.url()])
  .refine(
    (value) => !value || ["http:", "https:"].includes(new URL(value).protocol),
    "Use an HTTP or HTTPS URL.",
  )
  .transform((value) => value || null);
const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  githubUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  bio: z.string().trim().max(500),
});

export const updateProfileAction = authActionClient
  .metadata({ actionName: "profile.update" })
  .inputSchema(updateProfileSchema)
  .action(async ({ parsedInput: input, ctx: { access } }) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: input.fullName,
        bio: input.bio || null,
      })
      .eq("id", access.userId)
      .select("id")
      .single();

    if (error) throw new AppError("INTERNAL", "Your profile could not be updated.");

    try {
      await saveStudentProfessionalLinks(supabase, access.userId, [
        { platform: "github", url: input.githubUrl },
        { platform: "linkedin", url: input.linkedinUrl },
        { platform: "portfolio", url: input.portfolioUrl },
      ]);
    } catch (error) {
      console.error("[profile] professional links could not be saved", error);
      throw new AppError("INTERNAL", "Your professional links could not be saved.");
    }

    revalidatePath("/profile");
    revalidatePath("/settings/profile");
    return { success: true };
  });
