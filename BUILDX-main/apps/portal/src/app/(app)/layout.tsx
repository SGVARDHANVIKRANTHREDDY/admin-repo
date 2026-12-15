import { requireAccess } from "@buildx/auth/server";
import { AccessProvider } from "@buildx/auth/react";
import { getProfile } from "@buildx/db/queries/people";
import { createClient } from "@buildx/db/server";
import { redirect } from "next/navigation";
import { PortalShell } from "@/components/portal-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const access = await requireAccess();
  const supabase = await createClient();
  const [profile, { data: notifications, error }] = await Promise.all([
    getProfile(supabase, access.userId),
    supabase
      .from("buildx_notifications")
      .select("id, title, message, read_at, is_read, created_at")
      .eq("recipient_id", access.userId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  if (!profile?.full_name || !profile.roll_number) {
    redirect("/onboarding");
  }
  if (error) throw error;

  return (
    <AccessProvider access={access}>
      <PortalShell
        user={{
          fullName: profile.full_name ?? access.email,
          email: access.email,
          avatarUrl: profile.avatar_path,
        }}
        notifications={(notifications ?? []).map((notification) => ({
          id: notification.id,
          title: notification.title,
          body: notification.message,
          href: null,
          readAt: notification.read_at ?? (notification.is_read ? notification.created_at : null),
          createdAt: notification.created_at,
        }))}
      >
        {children}
      </PortalShell>
    </AccessProvider>
  );
}
