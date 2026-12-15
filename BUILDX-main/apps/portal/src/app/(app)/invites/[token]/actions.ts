"use server";

import { audit } from "@buildx/auth/server";
import { authActionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

export const respondInviteAction = authActionClient
  .metadata({ actionName: "team.respondInvite" })
  .inputSchema(z.object({ invitationId: z.uuid(), accept: z.boolean() }))
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const { data: invitation, error: lookupError } = await supabase
      .from("buildx_team_invitations")
      .select("id, team_id")
      .eq("id", parsedInput.invitationId)
      .eq("invited_student_id", access.userId)
      .maybeSingle();
    if (lookupError) throw new AppError("INTERNAL", "The invitation could not be loaded.");
    if (!invitation) throw new AppError("NOT_FOUND", "This invitation was not found.");

    const { data: changed, error } = await supabase.rpc(
      parsedInput.accept ? "accept_buildx_team_invitation" : "decline_buildx_team_invitation",
      { p_invitation_id: invitation.id },
    );
    if (error || !changed) {
      throw new AppError(
        error?.code === "42501" ? "FORBIDDEN" : "VALIDATION",
        error?.code === "42501"
          ? "This invitation belongs to another account."
          : "This invitation is invalid, expired or has already been answered.",
      );
    }

    await audit({
      access,
      action: parsedInput.accept ? "team.invite_accepted" : "team.invite_declined",
      entityType: "buildx_teams",
      entityId: invitation.team_id,
    });
    revalidatePath("/teams");
    redirect("/teams");
  });
