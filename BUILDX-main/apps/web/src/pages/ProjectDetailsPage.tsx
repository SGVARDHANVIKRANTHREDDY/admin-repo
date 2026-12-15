import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  ExternalLink,
  Eye,
  FileText,
  Github,
  Heart,
  Layers,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import { SafeImage } from "../components/SafeImage";
import { ProjectDiscussion } from "../components/discussion/ProjectDiscussion";
import { AppRoute, CommentReportReason, Project, ProjectComment, UserProfile } from "../types";

interface ProjectDetailsPageProps {
  project: Project;
  currentUser: UserProfile;
  projectComments: ProjectComment[];
  highlightedCommentId?: string | null;
  onBack: () => void;
  onNavigate: (route: AppRoute, options?: { projectId?: string; commentId?: string }) => void;
  onToggleBookmark: (projectId: string) => void;
  onToggleFollowProject: (projectId: string) => void;
  onToggleLikeProject: (projectId: string) => void;
  onToggleFollowMember: (projectId: string, memberId: string) => void;
  onPostComment: (params: {
    projectId: string;
    text: string;
    parentCommentId?: string | null;
    replyToCommentId?: string | null;
    replyToIdentity?: string | null;
  }) => { ok: boolean; error?: string } | void;
  onToggleCommentLike: (commentId: string) => void;
  onEditComment: (commentId: string, newText: string) => { ok: boolean; error?: string } | void;
  onDeleteComment: (commentId: string) => void;
  onReportComment: (commentId: string, reason: CommentReportReason, details?: string) => void;
  onClearHighlightedComment?: () => void;
  onToast: (title: string, description?: string, variant?: "success" | "error" | "info") => void;
}

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export const ProjectDetailsPage: React.FC<ProjectDetailsPageProps> = ({
  project,
  currentUser,
  projectComments,
  highlightedCommentId = null,
  onBack,
  onNavigate,
  onToggleBookmark,
  onToggleFollowProject,
  onToggleLikeProject,
  onToggleFollowMember,
  onPostComment,
  onToggleCommentLike,
  onEditComment,
  onDeleteComment,
  onReportComment,
  onClearHighlightedComment,
}) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeTab, setActiveTab] = useState<"overview" | "demo" | "team">("overview");

  const visibleDiscussionCount = projectComments.filter(
    (c) => c.projectId === project.id && !c.deleted,
  ).length;

  useEffect(() => {
    setActiveSlide(0);
    setActiveTab("overview");
  }, [project.id]);

  // Ensure Overview tab is active when deep-linking to a comment from notifications
  useEffect(() => {
    if (highlightedCommentId) {
      setActiveTab("overview");
    }
  }, [highlightedCommentId]);

  const handleJumpToDiscussion = () => {
    setActiveTab("overview");
    window.setTimeout(() => {
      const el = document.getElementById("project-discussion");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 60);
  };

  const gallery = project.images;
  const githubUrl = safeHttpUrl(project.githubUrl);
  const deployedUrl = safeHttpUrl(project.deployedUrl);

  return (
    <div className="min-h-screen bg-[#F3F7FC] pb-16">
      <div className="mx-auto max-w-[1380px] space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <span>/</span>
            <button
              type="button"
              onClick={() => onNavigate("projects")}
              className="cursor-pointer hover:text-[#0055F5]"
            >
              Projects
            </button>
            <span>/</span>
            <span className="text-[#0055F5]">{project.department}</span>
            <span>/</span>
            <span className="font-bold text-[#0B1026]">{project.title}</span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("guidance-request", { projectId: project.id })}
            className="cursor-pointer text-xs font-bold text-[#0055F5] hover:underline"
          >
            Request Admin Guidance for Similar Build →
          </button>
        </div>

        {/* Hero Section: Gallery + Metadata Card */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Gallery */}
          <div className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_20px_rgba(11,16,38,0.03)] lg:col-span-7">
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-slate-100">
              <SafeImage
                src={gallery[activeSlide] ?? ""}
                alt={
                  gallery.length > 0
                    ? `${project.title} image ${activeSlide + 1}`
                    : `No image available for ${project.title}`
                }
                className="h-full w-full object-cover"
              />

              {project.verified && (
                <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white shadow-md">
                  <ShieldCheck className="h-4 w-4" />
                  Admin Verified
                </span>
              )}

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveSlide((s) => (s - 1 + gallery.length) % gallery.length)}
                    className="absolute top-1/2 left-3 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSlide((s) => (s + 1) % gallery.length)}
                    className="absolute top-1/2 right-3 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Strip */}
            <div className="flex scrollbar-none items-center gap-2.5 overflow-x-auto pb-1">
              {gallery.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  className={`h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all ${
                    activeSlide === idx
                      ? "border-[#0055F5] ring-2 ring-[#0055F5]/20"
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <SafeImage
                    src={img}
                    alt={`Thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveTab("demo")}
                className="flex h-14 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCE1FF] bg-[#EBF3FF] px-3.5 text-xs font-bold text-[#0055F5] hover:bg-[#DCE8FF]"
              >
                <Video className="h-4 w-4" />
                <span>Watch Demo</span>
              </button>
            </div>
          </div>

          {/* Right Summary Metadata Card */}
          <div className="flex flex-col justify-between gap-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_20px_rgba(11,16,38,0.03)] lg:col-span-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[#EBF3FF] px-2.5 py-1 text-xs font-bold text-[#0055F5]">
                  {project.department}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {project.category}
                </span>
                {project.teamType && project.teamSize !== undefined && (
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {project.teamType} ({project.teamSize})
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl font-extrabold text-[#0B1026] sm:text-3xl">
                {project.title}
              </h1>

              <p className="text-sm leading-relaxed text-slate-600">{project.shortDesc}</p>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl border border-slate-100 bg-[#F8FBFF] p-3">
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                    <Calendar className="h-3.5 w-3.5" /> Uploaded
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-[#0B1026]">
                    {project.uploadedAt || "—"}
                  </p>
                </div>
                {project.verificationScore !== undefined && (
                  <div className="rounded-xl border border-slate-100 bg-[#F8FBFF] p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                      <ShieldCheck className="h-3.5 w-3.5" /> Readiness
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-emerald-600 tabular-nums">
                      {project.verificationScore}% Verified
                    </p>
                  </div>
                )}
                {project.verifiedBy && (
                  <div className="col-span-2 rounded-xl border border-slate-100 bg-[#F8FBFF] p-3">
                    <p className="text-[11px] font-semibold text-slate-400">Verified By</p>
                    <p className="mt-0.5 text-xs font-bold text-[#0B1026]">{project.verifiedBy}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Social & Link Actions */}
            <div className="space-y-3 border-t border-slate-100 pt-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => onToggleLikeProject(project.id)}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 tabular-nums hover:bg-rose-50 hover:text-rose-600"
                >
                  <Heart className="h-4 w-4 text-rose-500" />
                  <span>{project.likes ?? "Appreciate"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleJumpToDiscussion}
                  aria-label={`Jump to project discussion (${visibleDiscussionCount} comments)`}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 tabular-nums transition-colors hover:border-[#0055F5]/40 hover:bg-[#EBF3FF] hover:text-[#0055F5]"
                >
                  <MessageSquare className="h-4 w-4 text-[#0055F5]" />
                  <span>{visibleDiscussionCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleBookmark(project.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold ${
                    project.isBookmarked
                      ? "border-[#0055F5]/40 bg-[#EBF3FF] text-[#0055F5]"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Bookmark className="h-4 w-4" />
                  <span>{project.isBookmarked ? "Saved" : "Save"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFollowProject(project.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold ${
                    project.isFollowed
                      ? "border-[#0055F5] bg-[#0055F5] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {project.isFollowed ? (
                    <>
                      <UserCheck className="h-4 w-4" />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>Follow</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {githubUrl ? (
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#0B162C] px-4 py-3 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <Github className="h-4 w-4" aria-hidden="true" />
                    <span>Source Code</span>
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : (
                  <span className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-xs font-semibold text-slate-500">
                    <Github className="h-4 w-4" aria-hidden="true" />
                    <span>Source Code unavailable</span>
                  </span>
                )}
                {deployedUrl ? (
                  <a
                    href={deployedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#0055F5] px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#0043B3]"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Live Demo</span>
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : (
                  <span className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-xs font-semibold text-slate-500">
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Live Demo unavailable</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(11,16,38,0.03)]">
          <div className="flex scrollbar-none items-center gap-6 overflow-x-auto border-b border-slate-100 px-6 pt-4">
            {[
              { id: "overview", label: "Project Overview & Architecture", icon: FileText },
              { id: "demo", label: "Interactive Demo Video", icon: Video },
              { id: "team", label: "Team Members", icon: Users },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as "overview" | "demo" | "team")}
                  className={`inline-flex cursor-pointer items-center gap-2 border-b-2 pb-3.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-sm ${
                    active
                      ? "border-[#0055F5] text-[#0055F5]"
                      : "border-transparent text-slate-500 hover:text-[#0B1026]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-6 sm:p-8">
            {activeTab === "overview" && (
              <div className="space-y-8">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                  <div className="space-y-6 lg:col-span-8">
                    <div>
                      <h2 className="font-display mb-2 text-lg font-bold text-[#0B1026]">
                        Problem Statement
                      </h2>
                      <p className="text-sm leading-relaxed text-slate-600">
                        {project.problemStatement}
                      </p>
                    </div>

                    <div>
                      <h2 className="font-display mb-2 text-lg font-bold text-[#0B1026]">
                        Technical Abstract &amp; Solution
                      </h2>
                      <p className="text-sm leading-relaxed text-slate-600">{project.abstract}</p>
                    </div>

                    <div>
                      <h2 className="font-display mb-3 text-lg font-bold text-[#0B1026]">
                        Technologies &amp; Stack
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        {project.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE1FF] bg-[#F0F6FF] px-3.5 py-1.5 text-xs font-bold text-[#0055F5]"
                          >
                            <Code2 className="h-3.5 w-3.5" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Engagement & Repo Cards */}
                  <div className="space-y-4 lg:col-span-4">
                    <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-[#F8FBFF] p-5">
                      <h3 className="font-display text-sm font-bold text-[#0B1026]">
                        Repository &amp; Verification Metrics
                      </h3>
                      <div className="space-y-2 text-xs">
                        {project.views !== undefined && (
                          <div className="flex justify-between border-b border-slate-200/60 py-1.5">
                            <span className="text-slate-500">Total Views</span>
                            <span className="inline-flex items-center gap-1 font-bold text-[#0B1026] tabular-nums">
                              <Eye className="h-3.5 w-3.5 text-[#0055F5]" />
                              {project.views}
                            </span>
                          </div>
                        )}
                        {project.followersCount !== undefined && (
                          <div className="flex justify-between border-b border-slate-200/60 py-1.5">
                            <span className="text-slate-500">Project Followers</span>
                            <span className="font-bold text-[#0B1026] tabular-nums">
                              {project.followersCount}
                            </span>
                          </div>
                        )}
                        {project.academicYear && (
                          <div className="flex justify-between py-1.5">
                            <span className="text-slate-500">Academic Year</span>
                            <span className="font-bold text-[#0B1026]">{project.academicYear}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5 rounded-2xl border border-[#DCE1FF] bg-gradient-to-br from-[#EBF3FF] to-white p-5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0055F5]">
                        <Layers className="h-4 w-4" />
                        <span>Team Attribution</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600">
                        "Public team member details are not available."
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("team")}
                        className="cursor-pointer text-xs font-bold text-[#0055F5] hover:underline"
                      >
                        Inspect Team Profiles →
                      </button>
                    </div>
                  </div>
                </div>

                {/* Interactive Project Discussion Section (Authenticated Students Only) */}
                <ProjectDiscussion
                  project={project}
                  currentUser={currentUser}
                  comments={projectComments}
                  highlightedCommentId={highlightedCommentId}
                  onPostComment={onPostComment}
                  onToggleLike={onToggleCommentLike}
                  onEditComment={onEditComment}
                  onDeleteComment={onDeleteComment}
                  onReportComment={onReportComment}
                  onClearHighlightedComment={onClearHighlightedComment}
                />
              </div>
            )}

            {activeTab === "demo" && (
              <div className="mx-auto max-w-4xl space-y-4">
                {!project.demoVideoUrl ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <p className="font-semibold text-[#0B1026]">No demo video is available</p>
                    <p className="mt-1 text-sm text-slate-500">
                      The project owner has not added a demo video.
                    </p>
                  </div>
                ) : (
                  <video
                    controls
                    preload="metadata"
                    poster={project.images[0]}
                    src={project.demoVideoUrl}
                    className="aspect-video w-full rounded-2xl bg-[#0B162C] shadow-xl"
                    aria-label={`${project.title} demo video`}
                  >
                    Your browser does not support video playback.
                  </video>
                )}
              </div>
            )}

            {activeTab === "team" &&
              ((project.teamMembers?.length ?? 0) > 0 ? (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {project.teamMembers?.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-[#F8FBFF] p-5"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <SafeImage
                          src={member.avatarUrl}
                          alt={member.name}
                          className="h-12 w-12 shrink-0 rounded-xl object-cover ring-2 ring-white"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-display truncate text-sm font-bold text-[#0B1026]">
                              {member.name}
                            </p>
                            {member.isLead && (
                              <span className="rounded-md bg-[#EBF3FF] px-1.5 py-0.5 text-[10px] font-bold text-[#0055F5]">
                                Lead
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-slate-600">{member.role}</p>
                          <p className="text-[11px] text-slate-400">
                            {member.department} · {member.rollNo}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleFollowMember(project.id, member.id)}
                        className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                          member.isFollowing
                            ? "bg-[#EBF3FF] text-[#0055F5]"
                            : "bg-[#0055F5] text-white hover:bg-[#0043B3]"
                        }`}
                      >
                        {member.isFollowing ? "Following" : "Follow"}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  Contributor details are not available for this project.
                </p>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
