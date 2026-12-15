import React, { useState } from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FolderGit2,
  Github,
  Linkedin,
  MessageSquareMore,
  ShieldCheck,
  Users,
} from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { AppRoute, GuidanceRequest, Project, UserProfile } from "../types";

interface StudentProfilePageProps {
  user: UserProfile;
  projects: Project[];
  guidanceRequests: GuidanceRequest[];
  onNavigate: (route: AppRoute, options?: { projectId?: string }) => void;
  onToast: (title: string, description?: string) => void;
}

export const StudentProfilePage: React.FC<StudentProfilePageProps> = ({
  user,
  projects,
  guidanceRequests,
  onNavigate,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<"projects" | "guidance">("projects");
  const [statusFilter, setStatusFilter] = useState<
    "All" | "Verified" | "In-Progress" | "Unverified"
  >("All");

  const myProjects = projects.filter(
    (p) => p.uploadedBy === user.name || (p.teamMembers ?? []).some((m) => m.name === user.name),
  );

  const filteredProjects = myProjects.filter((p) =>
    statusFilter === "All" ? true : p.status === statusFilter,
  );

  const verifiedCount = myProjects.filter((p) => p.verified).length;

  return (
    <div className="space-y-6">
      {/* Hero Profile Card */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        <div className="relative h-36 bg-[#0B162C] sm:h-44">
          <SafeImage
            src={DESIGN_IMAGES.dashboardCampusBg}
            alt="Campus Banner"
            className="h-full w-full object-cover opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B162C]/70 via-transparent to-transparent" />
        </div>

        <div className="relative px-6 pb-6 sm:px-8 sm:pb-8">
          <div className="-mt-12 mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-end gap-4">
              <SafeImage
                src={user.avatarUrl}
                alt={user.name}
                className="h-24 w-24 shrink-0 rounded-2xl bg-white object-cover shadow-lg ring-4 ring-white"
              />
              <div className="pt-12 sm:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-extrabold text-[#0B1026]">
                    {user.name}
                  </h1>
                  {user.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified Student
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">
                  @{user.username} · {user.department} · {user.rollNo} · {user.year}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate("edit-profile")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0055F5] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#0043B3]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Profile</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("following")}
                className="cursor-pointer rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-[#0B1026] tabular-nums hover:bg-slate-200"
              >
                {user.followingCount} Following
              </button>
              <button
                type="button"
                onClick={() => onNavigate("followers")}
                className="cursor-pointer rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-[#0B1026] tabular-nums hover:bg-slate-200"
              >
                {user.followersCount} Followers
              </button>
            </div>
          </div>

          <p className="max-w-3xl text-sm leading-relaxed text-slate-600">{user.bio}</p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5">
              {user.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-lg bg-[#EBF3FF] px-3 py-1 text-xs font-bold text-[#0055F5]"
                >
                  {skill}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {[
                { icon: Github, label: "GitHub", url: user.githubUrl },
                { icon: Linkedin, label: "LinkedIn", url: user.linkedinUrl },
                { icon: ExternalLink, label: "Portfolio", url: user.portfolioUrl },
              ].map(({ icon: Icon, label, url }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onToast(`${label} Profile`, url)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#0055F5] hover:text-[#0055F5]"
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: "Total Projects",
            val: myProjects.length,
            icon: FolderGit2,
            color: "text-[#0055F5] bg-[#EBF3FF]",
          },
          {
            label: "Verified Builds",
            val: verifiedCount,
            icon: CheckCircle2,
            color: "text-emerald-600 bg-emerald-50",
          },
          {
            label: "Guidance Tickets",
            val: guidanceRequests.length,
            icon: MessageSquareMore,
            color: "text-violet-600 bg-violet-50",
          },
          {
            label: "Readiness Score",
            val: `${user.verificationScore}%`,
            icon: Award,
            color: "text-amber-600 bg-amber-50",
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${stat.color}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                <p className="font-display text-xl font-extrabold text-[#0B1026] tabular-nums">
                  {stat.val}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Portfolio Tabs */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 pt-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab("projects")}
              className={`cursor-pointer border-b-2 pb-3.5 text-sm font-bold ${
                activeTab === "projects"
                  ? "border-[#0055F5] text-[#0055F5]"
                  : "border-transparent text-slate-500 hover:text-[#0B1026]"
              }`}
            >
              Portfolio Projects ({myProjects.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("guidance")}
              className={`cursor-pointer border-b-2 pb-3.5 text-sm font-bold ${
                activeTab === "guidance"
                  ? "border-[#0055F5] text-[#0055F5]"
                  : "border-transparent text-slate-500 hover:text-[#0B1026]"
              }`}
            >
              Guidance History ({guidanceRequests.length})
            </button>
          </div>

          {activeTab === "projects" && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
              {(["All", "Verified", "In-Progress", "Unverified"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                    statusFilter === st
                      ? "bg-[#0055F5] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-6">
          {activeTab === "projects" ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredProjects.map((project) => (
                <div
                  key={project.id}
                  onClick={() => onNavigate("project-details", { projectId: project.id })}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/80 transition-all hover:border-[#0055F5]/40 hover:shadow-lg"
                >
                  <div className="relative h-36 overflow-hidden bg-slate-100">
                    <SafeImage
                      src={project.images[0]}
                      alt={project.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span
                      className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white ${
                        project.status === "Verified"
                          ? "bg-emerald-500"
                          : project.status === "In-Progress"
                            ? "bg-amber-500"
                            : "bg-slate-600"
                      }`}
                    >
                      {project.status}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between space-y-2 p-4">
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#0055F5]">
                        <span>{project.department}</span>
                        <span className="text-slate-400">{project.category}</span>
                      </div>
                      <h3 className="font-display mt-1 text-base font-bold text-[#0B1026] group-hover:text-[#0055F5]">
                        {project.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {project.shortDesc}
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {project.teamSize}
                      </span>
                      <span className="font-bold text-[#0055F5]">Open →</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {guidanceRequests.map((req) => (
                <div
                  key={req.id}
                  onClick={() => onNavigate("guidance-requests")}
                  className="flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FBFF] p-4 transition-colors hover:border-[#0055F5]/40 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                      <span className="text-[#0055F5]">{req.ticketCode}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">{req.category}</span>
                    </div>
                    <h4 className="font-display mt-0.5 text-sm font-bold text-[#0B1026]">
                      {req.projectTitle}
                    </h4>
                  </div>
                  <span className="inline-flex items-center gap-1 self-start rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 sm:self-center">
                    <Clock className="h-3.5 w-3.5 text-[#0055F5]" />
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
