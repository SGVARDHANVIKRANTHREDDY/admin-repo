"use server";

import { authActionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export const addSkillAction = authActionClient
  .metadata({ actionName: "skills.add" })
  .inputSchema(z.object({ name: z.string().trim().min(1).max(40) }))
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("student_skills")
      .upsert(
        { student_id: access.userId, skill_name: parsedInput.name },
        { onConflict: "student_id,skill_name", ignoreDuplicates: true },
      );
    if (error) throw new AppError("INTERNAL", "The skill could not be saved.");
    revalidatePath("/skills");
    revalidatePath("/profile");
    return { success: true };
  });

export const removeSkillAction = authActionClient
  .metadata({ actionName: "skills.remove" })
  .inputSchema(z.object({ skillId: z.uuid() }))
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("student_skills")
      .delete()
      .eq("student_id", access.userId)
      .eq("id", parsedInput.skillId);
    if (error) throw new AppError("INTERNAL", "The skill could not be removed.");
    revalidatePath("/skills");
    revalidatePath("/profile");
  });
