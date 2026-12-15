import { requireAccess } from "@buildx/auth/server";
import { listMyProjects } from "@buildx/db/queries/projects";
import { createClient } from "@buildx/db/server";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { StatCard } from "@buildx/ui/blocks/stat-card";
import { StatusBadge } from "@buildx/ui/blocks/status-badge";
import { Button } from "@buildx/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@buildx/ui/components/card";
import { formatDateTime, timeAgo } from "@buildx/utils";
import { Award, FilePlus2, FolderKanban, Rocket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const [projects, certificateResult, eventsResult, profileResult] = await Promise.all([
    listMyProjects(supabase, access.userId),
    supabase
      .from("buildx_certificates")
      .select("id", { count: "exact", head: true })
      .eq("student_id", access.userId),
    supabase
      .from("buildx_events")
      .select("id, title, starts_at")
      .eq("status", "published")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(3),
    supabase.from("profiles").select("full_name").eq("id", access.userId).maybeSingle(),
  ]);
  if (certificateResult.error) throw certificateResult.error;
  if (eventsResult.error) throw eventsResult.error;
  if (profileResult.error) throw profileResult.error;
  const live = projects.filter((project) => project.status === "approved").length;
  const inReview = projects.filter((project) =>
    ["pending", "under_review", "changes_requested"].includes(project.status),
  ).length;
  const needsAction = projects.filter((project) => project.status === "changes_requested");
  const firstName = profileResult.data?.full_name?.split(" ")[0] ?? "maker";

  return (
    <div className="grid gap-6">
      <PageHeader
        title={`Hi ${firstName} 👋`}
        description="Here's what's happening with your projects."
        actions={
          <Button asChild>
            <Link href="/projects/new">
              <FilePlus2 className="size-4" aria-hidden /> New project
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Projects" value={projects.length} icon={FolderKanban} />
        <StatCard label="In review" value={inReview} icon={FolderKanban} />
        <StatCard label="Live on showcase" value={live} icon={Rocket} />
        <StatCard label="Certificates" value={certificateResult.count ?? 0} icon={Award} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Needs your attention</CardTitle>
          </CardHeader>
          <CardContent>
            {needsAction.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nothing pending. Nice work.</p>
            ) : (
              <ul className="divide-y">
                {needsAction.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/projects/${p.id}`}
                      className="flex items-center justify-between gap-3 py-3 hover:underline"
                    >
                      <span className="truncate">{p.title}</span>
                      <span className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs">
                        {timeAgo(p.updated_at)} <StatusBadge status={p.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Upcoming events</CardTitle>
          </CardHeader>
          <CardContent>
            {eventsResult.data?.length ? (
              <ul className="grid gap-3 text-sm">
                {eventsResult.data.map((e) => (
                  <li key={e.id}>
                    <Link href={`/events`} className="font-medium hover:underline">
                      {e.title}
                    </Link>
                    <p className="text-muted-foreground text-xs">{formatDateTime(e.starts_at)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">No upcoming events.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
