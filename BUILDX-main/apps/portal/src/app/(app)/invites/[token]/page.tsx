import { requireAccess } from "@buildx/auth/server";
import { createClient } from "@buildx/db/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@buildx/ui/components/card";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InviteResponse } from "./invite-response";

export const metadata: Metadata = { title: "Team invite" };

export default async function InvitePage({ params }: PageProps<"/invites/[token]">) {
  const { token: invitationId } = await params;
  const access = await requireAccess({ next: `/invites/${invitationId}` });
  const supabase = await createClient();
  const { data: invitation, error } = await supabase
    .from("buildx_team_invitations")
    .select("id, team_id, invitation_status, expires_at, message")
    .eq("id", invitationId)
    .eq("invited_student_id", access.userId)
    .maybeSingle();
  if (error) throw error;
  if (!invitation) notFound();

  const { data: team, error: teamError } = await supabase
    .from("buildx_teams")
    .select("name, project_id")
    .eq("id", invitation.team_id)
    .maybeSingle();
  if (teamError) throw teamError;
  const projectResult = team?.project_id
    ? await supabase.from("projects").select("title").eq("id", team.project_id).maybeSingle()
    : { data: null, error: null };
  if (projectResult.error) throw projectResult.error;
  const expired = new Date(invitation.expires_at) < new Date();

  return (
    <div className="mx-auto max-w-md py-10">
      <Card>
        <CardHeader>
          <CardTitle>Join {team?.name ?? "a team"}</CardTitle>
          <CardDescription>
            {invitation.message ??
              (projectResult.data?.title
                ? `You have been invited to join the team working on ${projectResult.data.title}.`
                : "You have been invited to join a BuildX team.")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invitation.invitation_status !== "pending" || expired ? (
            <p className="text-muted-foreground text-sm">
              This invitation is{" "}
              {expired && invitation.invitation_status === "pending"
                ? "expired"
                : invitation.invitation_status}
              .
            </p>
          ) : (
            <InviteResponse invitationId={invitation.id} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
