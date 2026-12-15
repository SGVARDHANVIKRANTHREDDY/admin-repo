"use server";

import { authActionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export const markAllReadAction = authActionClient
  .metadata({ actionName: "notifications.markAllRead" })
  .action(async ({ ctx: { access } }) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("buildx_notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("recipient_id", access.userId)
      .is("read_at", null);
    if (error) throw error;
    revalidatePath("/", "layout");
    revalidatePath("/notifications");
  });

export const markNotificationReadAction = authActionClient
  .metadata({ actionName: "notifications.markRead" })
  .inputSchema(z.object({ notificationId: z.uuid() }))
  .action(async ({ parsedInput, ctx: { access } }) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("buildx_notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", parsedInput.notificationId)
      .eq("recipient_id", access.userId)
      .is("read_at", null);
    if (error) throw error;
    revalidatePath("/", "layout");
    revalidatePath("/notifications");
  });
