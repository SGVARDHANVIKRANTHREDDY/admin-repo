"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import type { StudentProject } from "@/lib/types";
import { cn, initials } from "@/lib/utils";
import { ArrowUp, BadgeCheck, ChevronLeft, ChevronRight, Star, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function PortalProjectCard({ project }: { project: StudentProject }) {
  const images = project.images.length
    ? project.images.map((i) => i.url)
    : project.coverUrl
      ? [project.coverUrl]
      : [];
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);

  const activeIdx = hovered && images.length > 1 && index === 0 ? 1 : index;
  const activeUrl = images[activeIdx];
  const excerpt = project.problem?.trim() || project.tagline;
  const lead = project.members.find((m) => m.role === "lead") ?? project.members[0];

  return (
    <article
      className="group bg-card shadow-card hover:border-primary/40 hover:shadow-overlay relative flex flex-col overflow-hidden rounded-xl border transition-all"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="from-brand/90 to-accent-brand/70 relative aspect-[16/9] overflow-hidden bg-gradient-to-br">
        {activeUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeUrl}
            alt={project.title}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div
            aria-hidden
            className="flex size-full items-center justify-center text-4xl font-bold text-white/90"
          >
            {project.title.slice(0, 1).toUpperCase()}
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <Badge variant="success" className="bg-background/95 text-foreground gap-1 shadow-xs">
            <BadgeCheck className="text-success size-3.5" aria-hidden />
            Verified
          </Badge>
          {project.status === "featured" ? (
            <Badge className="bg-background/95 text-foreground gap-1 shadow-xs">
              <Star className="fill-warning text-warning size-3.5" aria-hidden />
              Featured
            </Badge>
          ) : null}
        </div>

        {project.kind === "team" ? (
          <Badge
            variant="secondary"
            className="bg-background/90 text-foreground absolute top-3 right-3 gap-1 shadow-xs"
          >
            <Users className="size-3" aria-hidden /> Team
          </Badge>
        ) : null}

        {images.length > 1 ? (
          <div className="absolute inset-x-2 bottom-2 z-10 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous project image"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIndex((i) => (i - 1 + images.length) % images.length);
              }}
              className="bg-background/85 text-foreground hover:bg-background flex size-7 items-center justify-center rounded-full shadow-xs transition md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <div className="flex items-center gap-1 rounded-full bg-black/40 px-2 py-1">
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`View image ${i + 1} of ${images.length}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIndex(i);
                  }}
                  className={cn(
                    "size-1.5 rounded-full transition",
                    i === activeIdx ? "bg-white" : "bg-white/45",
                  )}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Next project image"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIndex((i) => (i + 1) % images.length);
              }}
              className="bg-background/85 text-foreground hover:bg-background flex size-7 items-center justify-center rounded-full shadow-xs transition md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">{project.departmentCode}</Badge>
          {project.tags.slice(0, 2).map((c) => (
            <Badge key={c.slug} variant="outline">
              {c.name}
            </Badge>
          ))}
        </div>

        <div className="space-y-1.5">
          <h3 className="text-base font-semibold tracking-tight">
            <Link
              href={`/projects/${project.id}`}
              className="hover:text-primary after:absolute after:inset-0 focus-visible:outline-none"
            >
              {project.title}
            </Link>
          </h3>
          <p className="text-muted-foreground line-clamp-2 text-sm">{excerpt}</p>
        </div>

        {project.techs.length ? (
          <div className="flex flex-wrap gap-1.5">
            {project.techs.slice(0, 3).map((t) => (
              <span
                key={t}
                className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs font-medium"
              >
                {t}
              </span>
            ))}
            {project.techs.length > 3 ? (
              <span className="text-muted-foreground px-1 text-xs">
                +{project.techs.length - 3}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="size-6">
              {lead?.avatarUrl ? <AvatarImage src={lead.avatarUrl} alt="" /> : null}
              <AvatarFallback className="text-[10px]">
                {initials(lead?.name ?? "BX")}
              </AvatarFallback>
            </Avatar>
            <span className="text-muted-foreground truncate">{lead?.name ?? "BuildX maker"}</span>
          </div>
          <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1 font-medium tabular-nums">
            <ArrowUp className="size-3.5" aria-hidden />
            <span className="sr-only">Upvotes:</span>
            {project.upvoteCount}
          </span>
        </div>
      </div>
    </article>
  );
}
