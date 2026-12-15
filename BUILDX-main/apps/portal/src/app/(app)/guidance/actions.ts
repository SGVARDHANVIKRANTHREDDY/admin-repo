"use server";

import { audit } from "@buildx/auth/server";
import { authActionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const guidanceSchema = z.object({
  subject: z.string().trim().min(5).max(200),
  abstract: z.string().trim().min(15).max(5000),
  contactPhone: z.string().trim().max(30).optional(),
  repoUrl: z.union([z.literal(""), z.url()]).optional(),
});

export const createGuidanceRequestAction = authActionClient
  .metadata({ actionName: "guidance.create" })
  .inputSchema(guidanceSchema)
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const body = [
      parsedInput.abstract,
      parsedInput.contactPhone ? `Contact phone: ${parsedInput.contactPhone}` : null,
      parsedInput.repoUrl ? `Repository: ${parsedInput.repoUrl}` : null,
    ]
      .filter((value): value is string => !!value)
      .join("\n\n");

    const { data: ticket, error } = await supabase
      .from("buildx_support_tickets")
      .insert({
        ticket_number: `BX-${new Date().getUTCFullYear()}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`,
        submitted_by: access.userId,
        subject: parsedInput.subject,
        description: body,
      })
      .select("id")
      .single();
    if (error) throw new AppError("INTERNAL", "The guidance request could not be created.");

    await audit({
      access,
      action: "guidance.request_created",
      entityType: "buildx_support_tickets",
      entityId: ticket.id,
      after: { subject: parsedInput.subject },
    });
    revalidatePath("/guidance");
    return { id: ticket.id };
  });
