"use server";

import { authActionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const educationSchema = z.object({
  id: z.uuid().optional(),
  degree: z.string().trim().min(2).max(120).nullable(),
  program: z.string().trim().max(120).nullable(),
  semester: z.string().trim().max(40).nullable(),
  startYear: z.number().int().min(2000).max(2100).nullable(),
  expectedGraduationYear: z.number().int().min(2000).max(2100).nullable(),
});

export const saveEducationAction = authActionClient
  .metadata({ actionName: "education.save" })
  .inputSchema(educationSchema)
  .action(async ({ parsedInput, ctx: { access } }) => {
    if (
      parsedInput.startYear &&
      parsedInput.expectedGraduationYear &&
      parsedInput.expectedGraduationYear < parsedInput.startYear
    ) {
      throw new AppError("VALIDATION", "Graduation year cannot be before start year.");
    }
    const supabase = await createClient();
    const payload = {
      user_id: access.userId,
      degree: parsedInput.degree,
      program: parsedInput.program,
      semester: parsedInput.semester,
      start_year: parsedInput.startYear,
      expected_graduation_year: parsedInput.expectedGraduationYear,
    };
    const query = parsedInput.id
      ? supabase
          .from("education_details")
          .update(payload)
          .eq("id", parsedInput.id)
          .eq("user_id", access.userId)
      : supabase.from("education_details").insert(payload);
    const { error } = await query;
    if (error) throw new AppError("INTERNAL", "Education details could not be saved.");
    revalidatePath("/education");
    revalidatePath("/profile");
  });

export const deleteEducationAction = authActionClient
  .metadata({ actionName: "education.delete" })
  .inputSchema(z.object({ id: z.uuid() }))
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("education_details")
      .delete()
      .eq("id", parsedInput.id)
      .eq("user_id", access.userId);
    if (error) throw new AppError("INTERNAL", "Education details could not be deleted.");
    revalidatePath("/education");
  });
