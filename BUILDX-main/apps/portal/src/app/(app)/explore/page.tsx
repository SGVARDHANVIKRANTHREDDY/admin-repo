import { listShowcaseCategories, listShowcaseProjects } from "@buildx/db/queries/projects";
import { createClient } from "@buildx/db/server";
import { EmptyState } from "@/components/blocks/states";
import { PageHeader } from "@/components/blocks/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Explore Projects" };

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const q = firstParam(raw.q)?.trim() || undefined;
  const category = firstParam(raw.category)?.trim() || undefined;
  const page = Math.max(1, Number(firstParam(raw.page) ?? "1") || 1);
  const supabase = await createClient();
  const [showcase, categories] = await Promise.all([
    listShowcaseProjects(supabase, { q, category, page, perPage: 12 }),
    listShowcaseCategories(supabase),
  ]);

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeader
        title="Explore Projects"
        description="Discover approved student projects from production records."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Explore Projects" }]}
      />
      <form className="flex flex-wrap items-end gap-3" method="get">
        <label className="grid gap-1 text-sm font-medium">
          Search
          <input
            name="q"
            defaultValue={q ?? ""}
            className="bg-background h-9 min-w-60 rounded-md border px-3"
            placeholder="Title or description"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Category
          <select
            name="category"
            defaultValue={category ?? ""}
            className="bg-background h-9 min-w-44 rounded-md border px-3"
          >
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" size="sm">
          Apply filters
        </Button>
      </form>

      {showcase.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matching approved projects"
          description="Try another search or category."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {showcase.items.map((project) => (
            <Card key={project.id}>
              <CardHeader className="gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {project.category ? <Badge variant="secondary">{project.category}</Badge> : null}
                  <Badge variant="outline" className="capitalize">
                    {project.submission_type}
                  </Badge>
                </div>
                <CardTitle className="text-base">
                  <Link href={`/projects/${project.id}`} className="hover:underline">
                    {project.title}
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm">
                <p className="text-muted-foreground line-clamp-3">{project.description}</p>
                {project.technologies.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {project.technologies.slice(0, 4).map((technology) => (
                      <Badge key={technology} variant="outline">
                        {technology}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
