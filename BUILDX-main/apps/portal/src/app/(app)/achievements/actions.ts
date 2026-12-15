"use server";

import { authActionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export const saveAchievementAction = authActionClient
  .metadata({ actionName: "achievements.save" })
  .inputSchema(
    z.object({
      id: z.uuid().optional(),
      title: z.string().trim().min(2).max(160),
      description: z.string().trim().max(1000).optional(),
      issuedBy: z.string().trim().max(160).optional(),
      awardedAt: z.string().date().optional(),
    }),
  )
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const payload = {
      student_id: access.userId,
      title: parsedInput.title,
      description: parsedInput.description ?? null,
      issuing_organization: parsedInput.issuedBy ?? null,
      achieved_on: parsedInput.awardedAt ?? null,
    };
    const query = parsedInput.id
      ? supabase
          .from("student_achievements")
          .update(payload)
          .eq("id", parsedInput.id)
          .eq("student_id", access.userId)
      : supabase.from("student_achievements").insert(payload);
    const { error } = await query;
    if (error) throw new AppError("INTERNAL", "The achievement could not be saved.");
    revalidatePath("/achievements");
  });

export const deleteAchievementAction = authActionClient
  .metadata({ actionName: "achievements.delete" })
  .inputSchema(z.object({ id: z.uuid() }))
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("student_achievements")
      .delete()
      .eq("id", parsedInput.id)
      .eq("student_id", access.userId);
    if (error) throw new AppError("INTERNAL", "The achievement could not be deleted.");
    revalidatePath("/achievements");
  });
