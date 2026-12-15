import { requireAccess } from "@buildx/auth/server";
import { getProjectById, getStatusHistory } from "@buildx/db/queries/projects";
import { createClient } from "@buildx/db/server";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { StatusBadge } from "@buildx/ui/blocks/status-badge";
import { Timeline, UserAvatarStack } from "@buildx/ui/blocks/timeline";
import { Badge } from "@buildx/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@buildx/ui/components/card";
import { formatDateTime } from "@buildx/utils";
import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChangeRequestResponse } from "./change-request-response";

export async function generateMetadata({ params }: PageProps<"/projects/[id]">): Promise<Metadata> {
  const { id } = await params;
  const project = await getProjectById(await createClient(), id);
  return { title: project?.title ?? "Project" };
}

const TONE: Record<string, "default" | "success" | "warning" | "danger" | "info"> = {
  pending: "info",
  under_review: "info",
  changes_requested: "warning",
  approved: "success",
  rejected: "danger",
};

function safeExternalUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const [{ id }, access] = await Promise.all([params, requireAccess()]);
  const supabase = await createClient();
  const project = await getProjectById(supabase, id);
  if (!project) notFound();

  const [{ data: changeRequests, error: requestsError }, history] = await Promise.all([
    supabase
      .from("project_change_requests")
      .select("id, request_details, status, requested_at, responded_at")
      .eq("project_id", id)
      .order("requested_at", { ascending: false }),
    getStatusHistory(supabase, id),
  ]);
  if (requestsError) throw requestsError;
  const openChangeRequest = changeRequests?.find((request) => !request.responded_at) ?? null;
  const links = [
    { label: "Repository", href: safeExternalUrl(project.github_url) },
    { label: "Live demo", href: safeExternalUrl(project.demo_url) },
  ].filter((link): link is { label: string; href: string } => !!link.href);
  const publicUrl =
    project.status === "approved" && project.published_at
      ? `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://buildxsvce.me"}/projects/${project.id}`
      : null;

  return (
    <div className="grid gap-6">
      <PageHeader
        title={project.title}
        description={project.category ?? "Project submission"}
        breadcrumbs={[{ label: "My projects", href: "/projects" }, { label: project.title }]}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={project.status} />
            {publicUrl ? (
              <a
                className="inline-flex items-center gap-1 text-sm underline"
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                View public project <ExternalLink className="size-3.5" aria-hidden />
              </a>
            ) : null}
          </div>
        }
      />

      {openChangeRequest ? (
        <Card className="border-warning/50 bg-warning/5">
          <CardHeader>
            <CardTitle>Additional information requested</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <p className="whitespace-pre-line">{openChangeRequest.request_details}</p>
            <ChangeRequestResponse requestId={openChangeRequest.id} />
          </CardContent>
        </Card>
      ) : null}

      {project.review_notes ? (
        <Card>
          <CardHeader>
            <CardTitle>Review feedback</CardTitle>
          </CardHeader>
          <CardContent className="text-sm whitespace-pre-line">{project.review_notes}</CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Project description</CardTitle>
            </CardHeader>
            <CardContent className="text-sm whitespace-pre-line">{project.description}</CardContent>
          </Card>
          {links.length ? (
            <Card>
              <CardHeader>
                <CardTitle>Links</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                {links.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm underline"
                  >
                    {link.label} <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Team</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <UserAvatarStack
                users={project.members.map((member) => ({
                  id: member.id,
                  name: member.id === access.userId ? "You" : "Teammate",
                }))}
              />
              <ul className="grid gap-1">
                {project.members.map((member) => (
                  <li key={member.id} className="flex justify-between">
                    <span>{member.id === access.userId ? "You" : "Teammate"}</span>
                    <span className="text-muted-foreground capitalize">{member.memberRole}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          {project.technologies.length ? (
            <Card>
              <CardHeader>
                <CardTitle>Technologies</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {project.technologies.map((technology) => (
                  <Badge key={technology} variant="secondary">
                    {technology}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle>Status history</CardTitle>
            </CardHeader>
            <CardContent>
              <Timeline
                items={history.map((event) => ({
                  id: event.id,
                  title: event.action.replaceAll("_", " "),
                  description: event.comments ?? undefined,
                  at: event.created_at,
                  tone: TONE[event.new_status ?? ""] ?? "default",
                }))}
              />
              <p className="text-muted-foreground mt-3 text-xs">
                Submitted {formatDateTime(project.submitted_at)}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
      <Link href="/projects" className="text-sm underline">
        Back to my projects
      </Link>
    </div>
  );
}
