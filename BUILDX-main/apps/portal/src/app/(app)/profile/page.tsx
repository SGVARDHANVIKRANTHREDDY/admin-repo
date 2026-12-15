import { requireAccess } from "@buildx/auth/server";
import { listMyProjects } from "@buildx/db/queries/projects";
import { createClient } from "@buildx/db/server";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { StatCard } from "@buildx/ui/blocks/stat-card";
import { StatusBadge } from "@buildx/ui/blocks/status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { initials } from "@/lib/utils";
import { Award, Briefcase, FolderKanban, GitBranch, Mail, Rocket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "My profile" };

function safeExternalUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default async function ProfilePage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const [
    { data: profile, error: profileError },
    projects,
    { count: certificateCount, error: certificateError },
    { data: skills, error: skillsError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, headline, roll_number, bio, avatar_path")
      .eq("id", access.userId)
      .maybeSingle(),
    listMyProjects(supabase, access.userId),
    supabase
      .from("buildx_certificates")
      .select("id", { count: "exact", head: true })
      .eq("student_id", access.userId),
    supabase
      .from("student_skills")
      .select("id, skill_name")
      .eq("student_id", access.userId)
      .order("skill_name"),
  ]);

  if (profileError) throw profileError;
  if (certificateError) throw certificateError;
  if (skillsError) throw skillsError;
  if (!profile) notFound();
  const liveProjects = projects.filter((project) => project.status === "approved");
  const fullName = profile.full_name ?? access.email;
  const [settingsResult, linksResult] = await Promise.all([
    supabase
      .from("student_profile_settings")
      .select("visibility")
      .eq("student_id", access.userId)
      .maybeSingle(),
    supabase
      .from("student_professional_links")
      .select("platform, url")
      .eq("student_id", access.userId),
  ]);
  if (settingsResult.error) throw settingsResult.error;
  if (linksResult.error) throw linksResult.error;
  const githubUrl = safeExternalUrl(
    linksResult.data?.find((link) => link.platform.toLowerCase() === "github")?.url ?? null,
  );
  const linkedinUrl = safeExternalUrl(
    linksResult.data?.find((link) => link.platform.toLowerCase() === "linkedin")?.url ?? null,
  );
  const avatarUrl = safeExternalUrl(profile.avatar_path);

  return (
    <div className="grid max-w-5xl gap-6">
      <PageHeader
        title="My profile"
        description="Your verified BuildX student identity and work."
        actions={
          <Button asChild size="sm">
            <Link href="/settings/profile">Edit profile</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-6 pt-6 sm:grid-cols-[auto_1fr]">
          <Avatar className="size-24">
            {avatarUrl ? <AvatarImage src={avatarUrl} alt={fullName} /> : null}
            <AvatarFallback className="text-2xl">{initials(fullName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-2xl font-semibold tracking-tight">{fullName}</h2>
                <p className="text-muted-foreground text-sm">
                  {profile.headline ?? "BuildX student"}
                  {profile.roll_number ? ` · ${profile.roll_number}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {settingsResult.data?.visibility ? (
                  <Badge variant="outline" className="capitalize">
                    {settingsResult.data.visibility} visibility
                  </Badge>
                ) : null}
              </div>
            </div>

            <p className="text-sm leading-relaxed">
              {profile.bio || "Add a short bio to tell others what you are building."}
            </p>
            <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
              <Mail className="size-3.5" aria-hidden />
              {access.email}
            </span>

            {skills?.length ? (
              <div className="flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <Badge key={skill.id} variant="secondary">
                    {skill.skill_name}
                  </Badge>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-1">
              {githubUrl ? (
                <Button asChild size="sm" variant="outline">
                  <a href={githubUrl} target="_blank" rel="noopener noreferrer">
                    <GitBranch className="size-3.5" aria-hidden /> GitHub
                  </a>
                </Button>
              ) : null}
              {linkedinUrl ? (
                <Button asChild size="sm" variant="outline">
                  <a href={linkedinUrl} target="_blank" rel="noopener noreferrer">
                    <Briefcase className="size-3.5" aria-hidden /> LinkedIn
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Projects" value={projects.length} icon={FolderKanban} />
        <StatCard label="Published" value={liveProjects.length} icon={Rocket} />
        <StatCard label="Certificates" value={certificateCount ?? 0} icon={Award} />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-base">Recent projects</CardTitle>
            <Link href="/projects" className="text-primary text-xs hover:underline">
              View all
            </Link>
          </div>
          <CardDescription>Projects you own or collaborate on.</CardDescription>
        </CardHeader>
        <CardContent>
          {projects.length ? (
            <ul className="grid gap-2.5">
              {projects.slice(0, 4).map((project) => (
                <li key={project.id}>
                  <Link
                    href={`/projects/${project.id}`}
                    className="hover:bg-accent flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{project.title}</p>
                      <p className="text-muted-foreground truncate text-xs">
                        {project.description}
                      </p>
                    </div>
                    <StatusBadge status={project.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">
              No projects yet.{" "}
              <Link className="underline" href="/projects/new">
                Create one
              </Link>
              .
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
