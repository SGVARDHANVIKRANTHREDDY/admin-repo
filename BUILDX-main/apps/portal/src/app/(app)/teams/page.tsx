import { requireAccess } from "@buildx/auth/server";
import { createClient } from "@buildx/db/server";
import { EmptyState } from "@buildx/ui/blocks/states";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { Badge } from "@buildx/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@buildx/ui/components/card";
import { Mail, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Teams" };

export default async function TeamsPage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const [membershipsResult, invitationsResult] = await Promise.all([
    supabase
      .from("buildx_team_members")
      .select("team_id, position, membership_status, joined_at")
      .eq("student_id", access.userId),
    supabase
      .from("buildx_team_invitations")
      .select("id, team_id, invitation_status, expires_at, message")
      .eq("invited_student_id", access.userId)
      .eq("invitation_status", "pending")
      .order("created_at", { ascending: false }),
  ]);
  if (membershipsResult.error) throw membershipsResult.error;
  if (invitationsResult.error) throw invitationsResult.error;

  const teamIds = [
    ...new Set([
      ...membershipsResult.data.map((membership) => membership.team_id),
      ...invitationsResult.data.map((invitation) => invitation.team_id),
    ]),
  ];
  const { data: teams, error: teamsError } = teamIds.length
    ? await supabase
        .from("buildx_teams")
        .select("id, name, description, team_type, project_id, status")
        .in("id", teamIds)
    : { data: [], error: null };
  if (teamsError) throw teamsError;
  const teamsById = new Map((teams ?? []).map((team) => [team.id, team]));
  const projectIds = [
    ...new Set((teams ?? []).flatMap((team) => (team.project_id ? [team.project_id] : []))),
  ];
  const { data: projects, error: projectsError } = projectIds.length
    ? await supabase.from("projects").select("id, title").in("id", projectIds)
    : { data: [], error: null };
  if (projectsError) throw projectsError;
  const projectsById = new Map((projects ?? []).map((project) => [project.id, project]));

  return (
    <div className="grid gap-6">
      <PageHeader title="Teams" description="Your production team memberships and invitations." />
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Your teams</h2>
        {membershipsResult.data.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {membershipsResult.data.map((membership) => {
              const team = teamsById.get(membership.team_id);
              const project = team?.project_id ? projectsById.get(team.project_id) : null;
              return (
                <Card key={membership.team_id}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle>{team?.name ?? "Team"}</CardTitle>
                        {team?.description ? (
                          <CardDescription>{team.description}</CardDescription>
                        ) : null}
                      </div>
                      <Badge variant="outline" className="capitalize">
                        {membership.position}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="grid gap-2 text-sm">
                    <p className="text-muted-foreground capitalize">
                      {team?.team_type ?? "Team"} · {membership.membership_status}
                    </p>
                    {project ? (
                      <Link
                        className="text-primary hover:underline"
                        href={`/projects/${project.id}`}
                      >
                        {project.title}
                      </Link>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={Users}
            title="No team memberships yet"
            description="Project team membership is recorded when a team project is submitted."
            action={
              <Link className="text-primary text-sm underline" href="/projects/new">
                Submit a team project
              </Link>
            }
          />
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Pending invitations</h2>
        {invitationsResult.data.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {invitationsResult.data.map((invitation) => {
              const team = teamsById.get(invitation.team_id);
              const expired = new Date(invitation.expires_at) < new Date();
              return (
                <li key={invitation.id}>
                  <Card>
                    <CardHeader>
                      <CardTitle>{team?.name ?? "Team invitation"}</CardTitle>
                      <CardDescription>
                        {invitation.message ?? "You have been invited to join this team."}
                        {expired ? " · Expired" : ""}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Link
                        className="text-primary inline-flex items-center gap-1.5 text-sm underline"
                        href={`/invites/${invitation.id}`}
                      >
                        <Mail className="size-4" aria-hidden /> Review invitation
                      </Link>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">You have no pending invitations.</p>
        )}
      </section>
    </div>
  );
}
