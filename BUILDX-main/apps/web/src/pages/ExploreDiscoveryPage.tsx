import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Cpu,
  Flame,
  HeartPulse,
  Layers,
  Leaf,
  Search,
  Shield,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { CATEGORIES, DEPARTMENTS } from "../data/taxonomy";
import { AppRoute, DepartmentCode, Project, ProjectCategory } from "../types";

interface ExploreDiscoveryPageProps {
  projects: Project[];
  initialDepartment?: DepartmentCode | null;
  initialCategory?: ProjectCategory | null;
  initialSearch?: string;
  initialSort?: "views" | "likes" | "score";
  onSyncExploreUrl?: (filters: {
    departments: DepartmentCode[];
    categories: ProjectCategory[];
    query: string;
    sort: "views" | "likes" | "score";
  }) => void;
  onNavigate: (route: AppRoute) => void;
  onOpenProject: (project: Project) => void;
}

const ITEMS_PER_PAGE = 6;

export const ExploreDiscoveryPage: React.FC<ExploreDiscoveryPageProps> = ({
  projects,
  initialDepartment = null,
  initialCategory = null,
  initialSearch = "",
  initialSort = "views",
  onSyncExploreUrl,
  onNavigate,
  onOpenProject,
}) => {
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [selectedDept, setSelectedDept] = useState<"ALL" | DepartmentCode>(
    initialDepartment ?? "ALL",
  );
  const [selectedCat, setSelectedCat] = useState<"ALL" | ProjectCategory>(initialCategory ?? "ALL");
  const [sortBy, setSortBy] = useState<"views" | "likes" | "score">(initialSort);
  const [currentPage, setCurrentPage] = useState(1);

  const resultsSectionRef = useRef<HTMLElement | null>(null);

  // Keep /explore URL query parameters cleanly synced without leaving /explore
  useEffect(() => {
    onSyncExploreUrl?.({
      departments: selectedDept !== "ALL" ? [selectedDept] : [],
      categories: selectedCat !== "ALL" ? [selectedCat] : [],
      query: searchInput,
      sort: sortBy,
    });
  }, [selectedDept, selectedCat, searchInput, sortBy, onSyncExploreUrl]);

  // Publicly accessible verified projects ONLY (no drafts, pending, or unverified projects)
  const verifiedProjects = useMemo(() => projects.filter((p) => p.verified), [projects]);

  const filteredProjects = useMemo(() => {
    const base = verifiedProjects
      .filter((p) => (selectedDept === "ALL" ? true : p.department === selectedDept))
      .filter((p) => (selectedCat === "ALL" ? true : p.category === selectedCat))
      .filter((p) => {
        if (!searchInput.trim()) return true;
        const q = searchInput.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.shortDesc.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          (p.uploadedBy ?? "").toLowerCase().includes(q) ||
          (p.department ?? "").toLowerCase().includes(q) ||
          (p.category ?? "").toLowerCase().includes(q)
        );
      });

    return [...base].sort((a, b) => {
      if (sortBy === "likes") return (b.likes ?? 0) - (a.likes ?? 0);
      if (sortBy === "score") return (b.verificationScore ?? 0) - (a.verificationScore ?? 0);
      return (b.views ?? 0) - (a.views ?? 0);
    });
  }, [verifiedProjects, selectedDept, selectedCat, searchInput, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedProjects = filteredProjects.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const trendingTags: ProjectCategory[] = [
    "AI/ML",
    "IoT",
    "Cybersecurity",
    "Healthcare",
    "Sustainability",
    "EdTech",
  ];

  const scrollToResults = () => {
    window.setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 40);
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    scrollToResults();
  };

  const handleSelectDepartment = (deptCode: DepartmentCode) => {
    setSelectedDept((prev) => (prev === deptCode ? "ALL" : deptCode));
    setCurrentPage(1);
    scrollToResults();
  };

  const handleSelectCategory = (category: ProjectCategory) => {
    setSelectedCat((prev) => (prev === category ? "ALL" : category));
    setCurrentPage(1);
    scrollToResults();
  };

  const clearAllFilters = () => {
    setSelectedDept("ALL");
    setSelectedCat("ALL");
    setSearchInput("");
    setSortBy("views");
    setCurrentPage(1);
  };

  const hasActiveFilters =
    selectedDept !== "ALL" || selectedCat !== "ALL" || searchInput.trim() !== "";

  const getDomainIcon = (cat: ProjectCategory) => {
    switch (cat) {
      case "AI/ML":
        return Sparkles;
      case "IoT":
        return Cpu;
      case "Cybersecurity":
        return Shield;
      case "Healthcare":
        return HeartPulse;
      case "Robotics":
        return Wrench;
      case "Sustainability":
        return Leaf;
      default:
        return Layers;
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F7FC] pb-16">
      {/* Hero Banner */}
      <section className="border-b border-slate-200/80 bg-gradient-to-br from-[#EBF3FF] via-white to-[#F0F6FF] py-10 lg:py-14">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE1FF] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0055F5] shadow-xs">
                <Compass className="h-3.5 w-3.5" />
                <span>Public Campus Innovation Discovery</span>
              </div>

              <h1 className="font-display text-3xl leading-tight font-extrabold text-[#0B1026] sm:text-4xl lg:text-[42px]">
                Explore Verified Student Projects Across{" "}
                <span className="text-[#0055F5]">Every Department</span>
              </h1>

              <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Browse all verified student innovations published on Build-X. Search by keyword,
                select any branch, or filter by technical domain right here.
              </p>

              {/* In-Page Verified Projects Search */}
              <form
                onSubmit={handleHeroSearch}
                className="flex max-w-xl flex-col gap-2.5 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Search AI chatbots, drones, IoT boards, or creators..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-3 pr-9 pl-10 text-sm shadow-xs focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setCurrentPage(1);
                      }}
                      className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="shrink-0 cursor-pointer rounded-xl bg-[#0055F5] px-6 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 hover:bg-[#0043B3]"
                >
                  Search Projects
                </button>
              </form>

              {/* In-Page Category Quick Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold text-slate-500">
                  <Flame className="h-3.5 w-3.5 text-amber-500" />
                  Quick Filter:
                </span>
                {trendingTags.map((tag) => {
                  const active = selectedCat === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleSelectCategory(tag)}
                      className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? "border-[#0055F5] bg-[#0055F5] text-white shadow-xs"
                          : "border-slate-200 bg-white text-slate-700 hover:border-[#0055F5] hover:text-[#0055F5]"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hero Artwork */}
            <div className="relative lg:col-span-5">
              <div className="relative rounded-3xl border border-slate-200/80 bg-white p-3 shadow-xl shadow-blue-900/5">
                <SafeImage
                  src={DESIGN_IMAGES.exploreHeroArt}
                  alt="Explore Campus Innovation"
                  className="h-64 w-full rounded-2xl object-cover sm:h-72"
                />
                <div className="absolute -bottom-4 left-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 font-bold text-emerald-600">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-lg leading-none font-extrabold text-[#0B1026] tabular-nums">
                      {verifiedProjects.length} Verified
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                      Admin-Reviewed Prototypes
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1380px] space-y-12 px-4 pt-12 sm:px-6 lg:px-8">
        {/* Explore by Department (filters right inside /explore) */}
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B1026]">
                Explore by Department
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Select any department branch to filter verified projects below on this page.
              </p>
            </div>
            {selectedDept !== "ALL" && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDept("ALL");
                  setCurrentPage(1);
                }}
                className="cursor-pointer self-start text-xs font-bold text-[#0055F5] hover:underline sm:self-end"
              >
                Show All Departments
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {DEPARTMENTS.map((dept) => {
              const liveCount = verifiedProjects.filter((p) => p.department === dept.code).length;
              const isSelected = selectedDept === dept.code;
              return (
                <button
                  key={dept.code}
                  type="button"
                  onClick={() => handleSelectDepartment(dept.code)}
                  className={`group cursor-pointer rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? "border-[#0055F5] bg-[#0055F5] shadow-lg shadow-blue-500/25"
                      : "border-slate-200/80 bg-white shadow-xs hover:bg-[#0055F5] hover:shadow-lg hover:shadow-blue-500/15"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-display text-base font-extrabold ${
                        isSelected ? "text-white" : "text-[#0B1026] group-hover:text-white"
                      }`}
                    >
                      {dept.code}
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-xs font-bold tabular-nums ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-[#EBF3FF] text-[#0055F5] group-hover:bg-white/20 group-hover:text-white"
                      }`}
                    >
                      {liveCount}
                    </span>
                  </div>
                  <p
                    className={`mt-1.5 truncate text-xs ${
                      isSelected ? "text-blue-100" : "text-slate-500 group-hover:text-blue-100"
                    }`}
                  >
                    {dept.fullName}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* All Public Verified Projects List (Search, Filter, Sort, Pagination) */}
        <section
          id="explore-verified-projects"
          ref={resultsSectionRef}
          className="scroll-mt-24 space-y-5"
        >
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B1026]">
                {selectedDept !== "ALL"
                  ? `Verified ${selectedDept} Projects`
                  : selectedCat !== "ALL"
                    ? `Verified ${selectedCat} Projects`
                    : "All Verified Campus Projects"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                Showing {pagedProjects.length} of {filteredProjects.length} verified projects on
                Build-X
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={selectedDept}
                onChange={(e) => {
                  setSelectedDept(e.target.value as "ALL" | DepartmentCode);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
              </select>

              <select
                value={selectedCat}
                onChange={(e) => {
                  setSelectedCat(e.target.value as "ALL" | ProjectCategory);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "views" | "likes" | "score")}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="views">Sort: Most Viewed</option>
                <option value="likes">Sort: Most Liked</option>
                <option value="score">Sort: Readiness Score</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>

          {/* Active filter badges */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2">
              {selectedDept !== "ALL" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-bold text-[#0055F5]">
                  Department: {selectedDept}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDept("ALL");
                      setCurrentPage(1);
                    }}
                    className="cursor-pointer hover:text-[#0B1026]"
                    aria-label="Remove department filter"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
              {selectedCat !== "ALL" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-bold text-[#0055F5]">
                  Category: {selectedCat}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCat("ALL");
                      setCurrentPage(1);
                    }}
                    className="cursor-pointer hover:text-[#0B1026]"
                    aria-label="Remove category filter"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
              {searchInput.trim() && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-bold text-[#0055F5]">
                  Search: &ldquo;{searchInput.trim()}&rdquo;
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setCurrentPage(1);
                    }}
                    className="cursor-pointer hover:text-[#0B1026]"
                    aria-label="Remove search filter"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
            </div>
          )}

          {pagedProjects.length === 0 ? (
            <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-12 text-center">
              <p className="font-display text-lg font-bold text-[#0B1026]">
                No verified projects match your current filters
              </p>
              <p className="text-xs text-slate-500">
                Try switching departments, clearing the search term, or browsing all verified
                builds.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="cursor-pointer rounded-xl bg-[#0055F5] px-5 py-2.5 text-xs font-bold text-white"
              >
                Show All Verified Projects
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {pagedProjects.map((project) => (
                <article
                  key={project.id}
                  onClick={() => onOpenProject(project)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all hover:border-[#0055F5]/40 hover:shadow-xl"
                >
                  <div className="relative h-44 overflow-hidden bg-slate-100">
                    <SafeImage
                      src={project.images[0]}
                      alt={project.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                      <CheckCircle2 className="h-3 w-3" />
                      Verified
                    </span>
                    <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#0B1026] shadow-xs">
                      {project.category}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0B1026] transition-colors group-hover:text-[#0055F5]">
                        {project.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {project.shortDesc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <SafeImage
                          src={project.authorAvatar ?? ""}
                          alt={project.uploadedBy ?? ""}
                          className="h-6 w-6 shrink-0 rounded-full object-cover"
                        />
                        <span className="truncate text-xs font-semibold text-slate-700">
                          {project.uploadedBy ? `By ${project.uploadedBy}` : null}
                        </span>
                        <span className="shrink-0 rounded-md bg-[#EBF3FF] px-2 py-0.5 text-[10px] font-extrabold text-[#0055F5]">
                          {project.department ?? null}
                        </span>
                      </div>

                      <span className="shrink-0 text-xs font-bold whitespace-nowrap text-[#0055F5]">
                        View Project →
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={safePage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              {Array.from({ length: totalPages }).map((_, idx) => {
                const page = idx + 1;
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`h-9 w-9 cursor-pointer rounded-xl text-xs font-bold tabular-nums ${
                      safePage === page
                        ? "bg-[#0055F5] text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {page}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={safePage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* Browse by Technical Domain (filters right inside /explore) */}
        <section className="space-y-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B1026]">
                Browse by Technical Domain
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Select any domain to filter verified projects directly on Explore.
              </p>
            </div>
            {selectedCat !== "ALL" && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCat("ALL");
                  setCurrentPage(1);
                }}
                className="cursor-pointer self-start text-xs font-bold text-[#0055F5] hover:underline sm:self-end"
              >
                Show All Domains
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((category) => {
              const Icon = getDomainIcon(category);
              const isSelected = selectedCat === category;
              const categoryProjects = verifiedProjects.filter(
                (project) => project.category === category,
              );
              const categoryTags = [
                ...new Set(categoryProjects.flatMap((project) => project.tags)),
              ].slice(0, 3);
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleSelectCategory(category)}
                  className={`group flex cursor-pointer flex-col justify-between gap-4 rounded-3xl border bg-white p-6 text-left transition-all ${
                    isSelected
                      ? "border-[#0055F5] shadow-lg ring-2 ring-[#0055F5]/20"
                      : "border-slate-200/80 hover:border-[#0055F5]/40 hover:shadow-xl hover:shadow-blue-900/5"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3FF] text-[#0055F5]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500 tabular-nums">
                        {categoryProjects.length} projects
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-[#0B1026] transition-colors group-hover:text-[#0055F5]">
                      {category}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600">
                      Approved {category} projects from BuildX students.
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex gap-1.5">
                      {categoryTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#0055F5] transition-transform group-hover:translate-x-1" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Innovation Lab CTA Banner */}
        <section className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-[#0B162C] p-8 text-white sm:p-10 md:flex-row md:items-center">
          <div className="max-w-xl space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5A9BFF]">
              <Sparkles className="h-4 w-4" />
              Build-X Campus Innovation Hub
            </span>
            <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
              Ready to Showcase Your Own Student Build?
            </h2>
            <p className="text-sm text-slate-300">
              Create your Build-X student account to publish projects, earn Admin Verification, and
              get direct Project Guidance from campus administrators.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate("signup")}
              className="cursor-pointer rounded-xl bg-[#0055F5] px-5 py-3 text-xs font-bold text-white hover:bg-[#0043B3]"
            >
              Sign Up Free
            </button>
            <button
              type="button"
              onClick={() => onNavigate("contact")}
              className="cursor-pointer rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-xs font-bold text-white hover:bg-white/20"
            >
              Contact Support
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
