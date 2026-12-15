"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, X } from "lucide-react";

type Option = { value: string; label: string };

export type ExploreFilterState = {
  q: string;
  department: string;
  category: string;
  tech: string;
  kind: string;
  sort: string;
};

const selectClass =
  "h-9 w-full min-w-0 rounded-md border bg-background px-3 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring sm:w-auto sm:max-w-[220px]";

export function ExploreFilters({
  departments,
  categories,
  techStacks,
  value,
  onChange,
  showKindAndSort = true,
}: {
  departments: Option[];
  categories: Option[];
  techStacks: Option[];
  value: ExploreFilterState;
  onChange: (patch: Partial<ExploreFilterState>) => void;
  showKindAndSort?: boolean;
}) {
  const hasFilters = !!(value.q || value.department || value.category || value.tech || value.kind);

  return (
    <div className="bg-card shadow-card grid min-w-0 gap-3 rounded-xl border p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              type="search"
              value={value.q}
              onChange={(e) => onChange({ q: e.target.value })}
              placeholder="Search by title, problem, or keyword…"
              aria-label="Search projects"
              className="pl-8"
            />
          </div>
        </div>

        {showKindAndSort ? (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Sort projects"
              className={selectClass}
              value={value.sort}
              onChange={(e) => onChange({ sort: e.target.value })}
            >
              <option value="newest">Recently published</option>
              <option value="upvoted">Most appreciated</option>
              <option value="alpha">Alphabetical (A–Z)</option>
              <option value="trending">Featured &amp; trending</option>
            </select>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filter by department"
          className={selectClass}
          value={value.department}
          onChange={(e) => onChange({ department: e.target.value })}
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          className={selectClass}
          value={value.category}
          onChange={(e) => onChange({ category: e.target.value })}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by technology"
          className={selectClass}
          value={value.tech}
          onChange={(e) => onChange({ tech: e.target.value })}
        >
          <option value="">All technologies</option>
          {techStacks.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        {showKindAndSort ? (
          <select
            aria-label="Filter by project type"
            className={selectClass}
            value={value.kind}
            onChange={(e) => onChange({ kind: e.target.value })}
          >
            <option value="">Solo &amp; Team</option>
            <option value="team">Team projects</option>
            <option value="solo">Individual builds</option>
          </select>
        ) : null}

        {hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange({
                q: "",
                department: "",
                category: "",
                tech: "",
                kind: "",
              })
            }
          >
            <X className="size-3.5" aria-hidden /> Clear
          </Button>
        ) : null}
      </div>
    </div>
  );
}
