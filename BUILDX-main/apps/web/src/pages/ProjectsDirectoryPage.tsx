import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  LayoutGrid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { CATEGORIES, DEPARTMENTS } from "../data/taxonomy";
import { AppRoute, DepartmentCode, Project, ProjectCategory } from "../types";

interface ProjectsDirectoryPageProps {
  projects: Project[];
  isAuthenticated: boolean;
  initialDepartments: DepartmentCode[];
  initialCategories: ProjectCategory[];
  initialSearch: string;
  initialSort: "views" | "likes" | "score";
  onSyncUrlFilters: (filters: {
    departments: DepartmentCode[];
    categories: ProjectCategory[];
    query: string;
    sort: "views" | "likes" | "score";
  }) => void;
  onNavigate: (route: AppRoute, options?: { projectId?: string }) => void;
  onOpenProject: (project: Project) => void;
  onToggleBookmark: (projectId: string) => void;
}

const ITEMS_PER_PAGE = 6;

export const ProjectsDirectoryPage: React.FC<ProjectsDirectoryPageProps> = ({
  projects,
  isAuthenticated,
  initialDepartments,
  initialCategories,
  initialSearch,
  initialSort,
  onSyncUrlFilters,
  onNavigate,
  onOpenProject,
  onToggleBookmark,
}) => {
  const [selectedDepts, setSelectedDepts] = useState<DepartmentCode[]>(initialDepartments);
  const [selectedCats, setSelectedCats] = useState<ProjectCategory[]>(initialCategories);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [sortBy, setSortBy] = useState<"views" | "likes" | "score">(initialSort);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [slideIndexes, setSlideIndexes] = useState<Record<string, number>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Sync URL query parameters when filters change (preserving multi-filters)
  useEffect(() => {
    onSyncUrlFilters({
      departments: selectedDepts,
      categories: selectedCats,
      query: searchQuery,
      sort: sortBy,
    });
  }, [selectedDepts, selectedCats, searchQuery, sortBy, onSyncUrlFilters]);

  const toggleDept = (code: DepartmentCode) => {
    setCurrentPage(1);
    setSelectedDepts((prev) =>
      prev.includes(code) ? prev.filter((d) => d !== code) : [...prev, code],
    );
  };

  const toggleCat = (cat: ProjectCategory) => {
    setCurrentPage(1);
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const clearAllFilters = () => {
    setSelectedDepts([]);
    setSelectedCats([]);
    setSearchQuery("");
    setSortBy("views");
    setCurrentPage(1);
  };

  // Both public mode and directory view display verified projects only (no private drafts/pending)
  const verifiedProjects = useMemo(() => projects.filter((p) => p.verified), [projects]);

  const filteredProjects = useMemo(() => {
    const base = verifiedProjects
      .filter((p) =>
        selectedDepts.length === 0
          ? true
          : p.department != null && selectedDepts.includes(p.department),
      )
      .filter((p) =>
        selectedCats.length === 0
          ? true
          : p.category != null && selectedCats.includes(p.category as ProjectCategory),
      )
      .filter((p) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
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
  }, [verifiedProjects, selectedDepts, selectedCats, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / ITEMS_PER_PAGE));
  const pagedProjects = filteredProjects.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  const stepSlide = (projectId: string, total: number, delta: number) => {
    setSlideIndexes((prev) => {
      const curr = prev[projectId] ?? 0;
      return { ...prev, [projectId]: (curr + delta + total) % total };
    });
  };

  const filterSidebarContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="font-display inline-flex items-center gap-2 text-sm font-bold text-[#0B1026]">
          <Filter className="h-4 w-4 text-[#0055F5]" />
          <span>Filters</span>
        </div>
        <button
          type="button"
          onClick={clearAllFilters}
          className="cursor-pointer text-xs font-semibold text-[#0055F5] hover:underline"
        >
          Clear All
        </button>
      </div>

      {/* Verified Notice */}
      <div className="flex items-center gap-2 rounded-xl border border-[#DCE1FF] bg-[#F0F6FF] p-3">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0055F5]" />
        <span className="text-xs font-bold text-[#0B1026]">Admin-Verified Projects</span>
      </div>

      {/* Department Checkboxes */}
      <div>
        <h4 className="mb-2.5 text-xs font-bold tracking-wider text-slate-400 uppercase">
          Department
        </h4>
        <div className="space-y-1.5">
          {DEPARTMENTS.map((dept) => {
            const checked = selectedDepts.includes(dept.code);
            const liveCount = verifiedProjects.filter((p) => p.department === dept.code).length;
            return (
              <label
                key={dept.code}
                className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  checked
                    ? "bg-[#EBF3FF] font-bold text-[#0055F5]"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDept(dept.code)}
                    className="h-3.5 w-3.5 rounded accent-[#0055F5]"
                  />
                  <span>{dept.label}</span>
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">{liveCount}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Category Checkboxes */}
      <div className="border-t border-slate-100 pt-2">
        <h4 className="mb-2.5 text-xs font-bold tracking-wider text-slate-400 uppercase">
          Category
        </h4>
        <div className="space-y-1.5">
          {CATEGORIES.map((cat) => {
            const checked = selectedCats.includes(cat);
            return (
              <label
                key={cat}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  checked
                    ? "bg-[#EBF3FF] font-bold text-[#0055F5]"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCat(cat)}
                  className="h-3.5 w-3.5 rounded accent-[#0055F5]"
                />
                <span>{cat}</span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F7FC] pb-16">
      {/* Directory Hero Banner */}
      <section className="border-b border-slate-200/80 bg-gradient-to-r from-[#EBF3FF] via-white to-[#EEF5FF]">
        <div className="mx-auto max-w-[1380px] px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="hidden lg:col-span-3 lg:block">
              <SafeImage
                src={DESIGN_IMAGES.directoryCampusLeft}
                alt="Campus Innovation Lab"
                className="h-36 w-full rounded-2xl border border-slate-200/80 object-cover shadow-sm"
              />
            </div>

            <div className="space-y-2.5 text-center lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCE1FF] px-3 py-1 text-xs font-bold text-[#0055F5]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified Projects Directory
              </span>
              <h1 className="font-display text-2xl font-extrabold text-[#0B1026] sm:text-3xl lg:text-4xl">
                Discover Campus Engineering Innovations
              </h1>
              <p className="mx-auto max-w-xl text-sm text-slate-600">
                Filter admin-verified student projects by department, technical domain, and team
                structure.
              </p>

              {/* Upload Project CTA shown ONLY in Authenticated Mode */}
              {isAuthenticated && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate("upload")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0055F5] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0043B3]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Upload Project</span>
                  </button>
                </div>
              )}
            </div>

            <div className="hidden items-center justify-end gap-3 lg:col-span-3 lg:flex">
              <SafeImage
                src={DESIGN_IMAGES.directoryPillarsBadge}
                alt="Innovation Pillars"
                className="h-20 w-20 rounded-2xl border border-slate-200 bg-white object-contain p-1.5 shadow-sm"
              />
              <SafeImage
                src={DESIGN_IMAGES.directoryTrioRight}
                alt="Student Creators"
                className="h-28 w-32 rounded-2xl border border-slate-200 object-cover shadow-sm"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-[1380px] flex-col gap-7 px-4 pt-7 sm:px-6 lg:flex-row lg:px-8">
        {/* Left Sidebar Desktop */}
        <aside className="hidden w-68 shrink-0 lg:block">
          <div className="sticky top-[90px] rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_18px_rgba(11,16,38,0.03)]">
            {filterSidebarContent}
          </div>
        </aside>

        {/* Mobile Filter Drawer */}
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 flex bg-slate-900/40 backdrop-blur-xs lg:hidden">
            <div className="h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-5 shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-display text-base font-bold">Filter Directory</span>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterSidebarContent}
            </div>
          </div>
        )}

        {/* Right Main Content */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* Controls Bar */}
          <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_4px_18px_rgba(11,16,38,0.03)] sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#EBF3FF] px-3 py-2.5 text-xs font-bold text-[#0055F5] lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
              </button>
              <div className="relative flex-1">
                <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by project name, technology tag, or student..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pr-4 pl-10 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2.5 sm:justify-end">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "views" | "likes" | "score")}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="views">Sort: Most Viewed</option>
                <option value="likes">Sort: Most Liked</option>
                <option value="score">Sort: Verification Score</option>
              </select>

              <div className="inline-flex items-center rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`cursor-pointer rounded-lg p-1.5 ${
                    viewMode === "grid" ? "bg-white text-[#0055F5] shadow-xs" : "text-slate-500"
                  }`}
                  aria-label="Grid view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`cursor-pointer rounded-lg p-1.5 ${
                    viewMode === "list" ? "bg-white text-[#0055F5] shadow-xs" : "text-slate-500"
                  }`}
                  aria-label="List view"
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Chips */}
          {(selectedDepts.length > 0 || selectedCats.length > 0 || searchQuery.trim()) && (
            <div className="flex flex-wrap items-center gap-2">
              {selectedDepts.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDept(d)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0055F5] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  <span>{d}</span>
                  <X className="h-3 w-3" />
                </button>
              ))}
              {selectedCats.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleCat(c)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#EBF3FF] px-2.5 py-1 text-xs font-semibold text-[#0055F5]"
                >
                  <span>{c}</span>
                  <X className="h-3 w-3" />
                </button>
              ))}
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  <span>&ldquo;{searchQuery.trim()}&rdquo;</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          {/* Results Count */}
          <p className="text-xs font-semibold text-slate-500 tabular-nums">
            Showing {pagedProjects.length} of {filteredProjects.length} verified projects
          </p>

          {/* Cards */}
          {pagedProjects.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <p className="font-display text-lg font-bold text-[#0B1026]">
                No matching verified projects found
              </p>
              <p className="text-sm text-slate-500">
                Try clearing some department or category filters.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="cursor-pointer rounded-xl bg-[#0055F5] px-5 py-2.5 text-xs font-bold text-white"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
                  : "space-y-4"
              }
            >
              {pagedProjects.map((project) => {
                const activeIdx = slideIndexes[project.id] ?? 0;
                const activeImg = project.images[activeIdx] ?? project.images[0];
                return (
                  <div
                    key={project.id}
                    className={`flex overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all hover:border-[#0055F5]/40 hover:shadow-xl hover:shadow-blue-900/5 ${
                      viewMode === "list" ? "flex-col sm:flex-row" : "flex-col"
                    }`}
                  >
                    {/* Carousel Image */}
                    <div
                      className={`group relative shrink-0 bg-slate-100 ${
                        viewMode === "list" ? "h-48 sm:h-auto sm:w-64" : "h-44"
                      }`}
                    >
                      <SafeImage
                        src={activeImg}
                        alt={project.title}
                        className="h-full w-full cursor-pointer object-cover"
                        onClick={() => onOpenProject(project)}
                      />

                      <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </span>

                      {/* Bookmark button shown ONLY to authenticated students */}
                      {isAuthenticated && (
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(project.id)}
                          className={`absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg backdrop-blur-md transition-colors ${
                            project.isBookmarked
                              ? "bg-[#0055F5] text-white"
                              : "bg-white/90 text-slate-600 hover:text-[#0055F5]"
                          }`}
                          aria-label="Bookmark"
                        >
                          <Bookmark className="h-4 w-4" />
                        </button>
                      )}

                      {isAuthenticated && project.images.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => stepSlide(project.id, project.images.length, -1)}
                            className="absolute top-1/2 left-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100"
                            aria-label="Previous image"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => stepSlide(project.id, project.images.length, 1)}
                            className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100"
                            aria-label="Next image"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1">
                            {project.images.map((_, idx) => (
                              <span
                                key={idx}
                                className={`h-1.5 rounded-full transition-all ${
                                  idx === activeIdx ? "w-4 bg-white" : "w-1.5 bg-white/55"
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Body */}
                    <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                      <div>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-[#EBF3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0055F5]">
                              {project.department}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              {project.category}
                            </span>
                          </div>
                          {isAuthenticated && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 tabular-nums">
                              <Users className="h-3.5 w-3.5 text-slate-400" />
                              {project.teamSize} {project.teamSize === 1 ? "Member" : "Members"}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenProject(project)}
                          className="font-display cursor-pointer text-left text-lg font-bold text-[#0B1026] transition-colors hover:text-[#0055F5]"
                        >
                          {project.title}
                        </button>

                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {project.shortDesc}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                        <div className="flex min-w-0 items-center gap-2.5 text-xs text-slate-500 tabular-nums">
                          <SafeImage
                            src={project.authorAvatar ?? ""}
                            alt={project.uploadedBy ?? ""}
                            className="h-6 w-6 shrink-0 rounded-full object-cover"
                          />
                          <span className="truncate font-semibold text-slate-700">
                            {project.uploadedBy ? `By ${project.uploadedBy}` : null}
                          </span>
                          {isAuthenticated && (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <Eye className="h-3.5 w-3.5" />
                              {project.views}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenProject(project)}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-bold text-[#0055F5] hover:underline"
                        >
                          <span>View Project</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={currentPage === 1}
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
                      currentPage === page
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
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
