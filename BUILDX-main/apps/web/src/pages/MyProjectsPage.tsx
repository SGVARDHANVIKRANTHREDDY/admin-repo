import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FolderGit2,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { AppRoute, Project, ProjectStatus, UserProfile } from "../types";

interface MyProjectsPageProps {
  user: UserProfile;
  projects: Project[];
  onNavigate: (route: AppRoute, options?: { projectId?: string }) => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
}

export const MyProjectsPage: React.FC<MyProjectsPageProps> = ({
  user,
  projects,
  onNavigate,
  onEditProject,
  onDeleteProject,
}) => {
  const [statusFilter, setStatusFilter] = useState<"All" | ProjectStatus>("All");
  const [searchQuery, setSearchQuery] = useState("");

  const myProjects = useMemo(
    () =>
      projects.filter(
        (p) =>
          p.uploadedBy === user.name || (p.teamMembers ?? []).some((m) => m.name === user.name),
      ),
    [projects, user.name],
  );

  const filtered = useMemo(() => {
    return myProjects
      .filter((p) => (statusFilter === "All" ? true : p.status === statusFilter))
      .filter((p) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return p.title.toLowerCase().includes(q) || (p.category ?? "").toLowerCase().includes(q);
      });
  }, [myProjects, statusFilter, searchQuery]);

  const verifiedCount = myProjects.filter((p) => p.status === "Verified").length;
  const draftCount = myProjects.filter((p) => p.status === "In-Progress").length;
  const unverifiedCount = myProjects.filter((p) => p.status === "Unverified").length;

  return (
    <div className="space-y-6">
      {/* Banner Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-[#0B162C] p-6 text-white shadow-md sm:p-8">
        <div className="pointer-events-none absolute inset-0 opacity-25">
          <SafeImage
            src={DESIGN_IMAGES.myProjectsBanner}
            alt="My Projects Banner"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
              My Projects &amp; Drafts
            </h1>
            <p className="mt-1 text-xs text-blue-100 sm:text-sm">
              Manage your verified submissions, resume saved drafts, and track Admin Verification
              status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("upload")}
            className="inline-flex cursor-pointer items-center gap-2 self-start rounded-xl bg-[#0055F5] px-5 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#0043B3] sm:self-center"
          >
            <Plus className="h-4 w-4" />
            <span>Upload Project</span>
          </button>
        </div>
      </div>

      {/* 3 Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Verified</p>
            <p className="font-display text-2xl font-extrabold text-[#0B1026] tabular-nums">
              {verifiedCount}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">In-Progress / Drafts</p>
            <p className="font-display text-2xl font-extrabold text-[#0B1026] tabular-nums">
              {draftCount}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-[#0055F5]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Awaiting Verification</p>
            <p className="font-display text-2xl font-extrabold text-[#0B1026] tabular-nums">
              {unverifiedCount}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex scrollbar-none items-center gap-1.5 overflow-x-auto">
          {(["All", "Verified", "In-Progress", "Unverified"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
                statusFilter === st
                  ? "bg-[#0055F5] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search my projects..."
            className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs focus:border-[#0055F5] focus:outline-none"
          />
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-12 text-center">
          <FolderGit2 className="mx-auto h-10 w-10 text-slate-300" />
          <p className="font-display text-base font-bold text-[#0B1026]">
            No projects in this filter
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter("All");
              setSearchQuery("");
            }}
            className="cursor-pointer rounded-xl bg-[#0055F5] px-4 py-2 text-xs font-bold text-white"
          >
            Show All Projects
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all hover:shadow-lg"
            >
              <div className="relative h-40 bg-slate-100">
                <SafeImage
                  src={project.images[0]}
                  alt={project.title}
                  className="h-full w-full object-cover"
                />
                <span
                  className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${
                    project.status === "Verified"
                      ? "bg-emerald-500"
                      : project.status === "In-Progress"
                        ? "bg-amber-500"
                        : "bg-slate-700"
                  }`}
                >
                  {project.status}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#0055F5]">
                    <span>
                      {project.department} · {project.category}
                    </span>
                    <span className="text-slate-400">{project.uploadedAt}</span>
                  </div>
                  <h3 className="font-display mt-1 text-lg font-bold text-[#0B1026]">
                    {project.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{project.shortDesc}</p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => onNavigate("project-details", { projectId: project.id })}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#EBF3FF] px-3 py-2 text-xs font-bold text-[#0055F5] hover:bg-[#DCE8FF]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditProject(project)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{project.status === "In-Progress" ? "Resume" : "Edit"}</span>
                    </button>
                    {!project.verified && (
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        className="cursor-pointer rounded-xl p-2 text-rose-500 hover:bg-rose-50"
                        aria-label="Delete draft"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
