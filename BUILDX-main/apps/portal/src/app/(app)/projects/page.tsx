import { requireAccess } from "@buildx/auth/server";
import { listMyProjects } from "@buildx/db/queries/projects";
import { createClient } from "@buildx/db/server";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { EmptyState } from "@buildx/ui/blocks/states";
import { StatusBadge } from "@buildx/ui/blocks/status-badge";
import { Button } from "@buildx/ui/components/button";
import { timeAgo } from "@buildx/utils";
import { FilePlus2, FolderKanban } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "My projects" };

export default async function ProjectsPage() {
  const access = await requireAccess();
  const projects = await listMyProjects(await createClient(), access.userId);

  return (
    <div>
      <PageHeader
        title="My projects"
        description="Project submissions you own or are a team member of."
        actions={
          <Button asChild>
            <Link href="/projects/new">
              <FilePlus2 className="size-4" aria-hidden /> New project
            </Link>
          </Button>
        }
      />
      {projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Submit your first project for review."
          action={
            <Button asChild>
              <Link href="/projects/new">Create your first project</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}`}
                className="bg-card shadow-card hover:border-primary/50 flex flex-col gap-2 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.title}</p>
                  <p className="text-muted-foreground truncate text-sm">{p.description}</p>
                </div>
                <div className="text-muted-foreground flex shrink-0 items-center gap-3 text-xs">
                  <span>Updated {timeAgo(p.updated_at)}</span>
                  <StatusBadge status={p.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
