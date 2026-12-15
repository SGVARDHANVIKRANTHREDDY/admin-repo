import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  FileUp,
  HelpCircle,
  Lightbulb,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
  X,
} from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { CATEGORIES, DEPARTMENTS } from "../data/taxonomy";
import {
  AppRoute,
  DepartmentCode,
  GuidanceRequest,
  Project,
  ProjectCategory,
  TeamMember,
  UserProfile,
} from "../types";

interface UploadAndGuidancePageProps {
  mode: "complete" | "guidance";
  user: UserProfile;
  editingProject?: Project | null;
  onSwitchMode: (mode: "complete" | "guidance") => void;
  onSubmitProject: (project: Project, isDraft: boolean) => void;
  onSubmitGuidance: (request: GuidanceRequest) => void;
  onNavigate: (route: AppRoute) => void;
}

export const UploadAndGuidancePage: React.FC<UploadAndGuidancePageProps> = ({
  mode,
  user,
  editingProject,
  onSwitchMode,
  onSubmitProject,
  onSubmitGuidance,
  onNavigate,
}) => {
  // Complete Project State
  const [title, setTitle] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [abstract, setAbstract] = useState("");
  const [department, setDepartment] = useState<DepartmentCode>(user.department);
  const [category, setCategory] = useState<ProjectCategory>("AI/ML");
  const [tags, setTags] = useState<string[]>(["React", "TypeScript"]);
  const [tagInput, setTagInput] = useState("");
  const [teamType, setTeamType] = useState<"Individual" | "Team">("Team");
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([
    {
      id: "tm-creator",
      name: user.name,
      rollNo: user.rollNo,
      department: user.department,
      role: "Team Lead",
      avatarUrl: user.avatarUrl,
      isLead: true,
    },
    {
      id: "tm-2",
      name: "P. Harsha",
      rollNo: "22B81A6614",
      department: "CSM",
      role: "Co-Developer",
      avatarUrl: DESIGN_IMAGES.avatars.harsha,
    },
  ]);
  const [githubUrl, setGithubUrl] = useState("https://github.com/nikhil-buildx/");
  const [deployedUrl, setDeployedUrl] = useState("");
  const [selectedPresetImg, setSelectedPresetImg] = useState(0);

  // Guidance Request State
  const [guidanceTitle, setGuidanceTitle] = useState("");
  const [guidanceDept, setGuidanceDept] = useState<DepartmentCode>(user.department);
  const [guidanceCat, setGuidanceCat] = useState<ProjectCategory>("AI/ML");
  const [issueDescription, setIssueDescription] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const presetThumbnails = [
    DESIGN_IMAGES.projects.campusAssist[0],
    DESIGN_IMAGES.projects.agroDrone[0],
    DESIGN_IMAGES.projects.safeNet[0],
    DESIGN_IMAGES.projects.mediTrack[0],
    DESIGN_IMAGES.codingDraftThumb,
  ];

  useEffect(() => {
    if (editingProject) {
      setTitle(editingProject.title);
      setShortDesc(editingProject.shortDesc ?? "");
      setProblemStatement(editingProject.problemStatement ?? "");
      setAbstract(editingProject.abstract ?? "");
      if (editingProject.department) setDepartment(editingProject.department);
      if (editingProject.category) {
        const category = CATEGORIES.find((item) => item === editingProject.category);
        if (category) setCategory(category);
      }
      setTags(editingProject.tags);
      setTeamType(editingProject.teamType ?? "Individual");
      setTeamMembers(editingProject.teamMembers ?? []);
      setGithubUrl(editingProject.githubUrl);
      setDeployedUrl(editingProject.deployedUrl);
    }
  }, [editingProject]);

  const handleAddTag = () => {
    const clean = tagInput.trim();
    if (!clean || tags.includes(clean) || tags.length >= 8) return;
    setTags((prev) => [...prev, clean]);
    setTagInput("");
  };

  const handleAddMember = () => {
    if (teamMembers.length >= 5) return;
    setTeamMembers((prev) => [
      ...prev,
      {
        id: `tm-${Date.now()}`,
        name: "",
        rollNo: "",
        department: user.department,
        role: "Collaborator",
        avatarUrl: DESIGN_IMAGES.avatars.divya,
      },
    ]);
  };

  const handleMemberChange = (idx: number, field: keyof TeamMember, value: string) => {
    setTeamMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  const handleRemoveMember = (idx: number) => {
    if (teamMembers.length <= 1) return;
    setTeamMembers((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleProjectSubmit = (isDraft: boolean) => {
    setFormError(null);
    if (!title.trim() || !shortDesc.trim()) {
      setFormError("Please provide at least a Project Title and Short Summary.");
      return;
    }

    const activeTeam =
      teamType === "Individual"
        ? [teamMembers[0]]
        : teamMembers.filter((m) => m.name.trim() !== "");

    const newProject: Project = {
      id: editingProject?.id ?? `proj-${Date.now()}`,
      title: title.trim(),
      shortDesc: shortDesc.trim(),
      problemStatement:
        problemStatement.trim() ||
        "Addressing real campus engineering bottlenecks with scalable architecture.",
      abstract:
        abstract.trim() ||
        "Modular implementation tested on campus hardware and verified test cases.",
      department,
      category,
      tags: tags.length > 0 ? tags : [category],
      status: isDraft ? "In-Progress" : "Unverified",
      verified: false,
      teamType,
      teamSize: activeTeam.length || 1,
      teamMembers: activeTeam.length > 0 ? activeTeam : [teamMembers[0]],
      images: [
        presetThumbnails[selectedPresetImg],
        ...DESIGN_IMAGES.projects.campusAssist.slice(1),
      ],
      githubUrl: githubUrl.trim() || "https://github.com/buildx-campus",
      deployedUrl: deployedUrl.trim(),
      views: editingProject?.views ?? 12,
      likes: editingProject?.likes ?? 1,
      followersCount: editingProject?.followersCount ?? 1,
      isBookmarked: editingProject?.isBookmarked ?? false,
      uploadedAt: isDraft ? "Draft saved today" : "Submitted today",
      uploadedBy: user.name,
      authorAvatar: user.avatarUrl,
      academicYear: "2024–25",
      verificationScore: isDraft ? 65 : 82,
      lastUpdated: isDraft ? "Saved just now" : "Pending Admin Verification",
    };

    onSubmitProject(newProject, isDraft);
  };

  const handleGuidanceSubmit = (isDraft: boolean) => {
    setFormError(null);
    if (!guidanceTitle.trim() || !issueDescription.trim()) {
      setFormError("Please enter a Project Title and describe your technical bottleneck.");
      return;
    }

    const ticket: GuidanceRequest = {
      id: `gr-${Date.now()}`,
      ticketCode: `GR-2025-${Math.floor(110 + Math.random() * 880)}`,
      projectTitle: guidanceTitle.trim(),
      category: guidanceCat,
      department: guidanceDept,
      studentName: user.name,
      rollNo: user.rollNo,
      email: user.email,
      issueDescription: issueDescription.trim(),
      attachmentName: attachmentName || undefined,
      status: isDraft ? "Draft" : "Pending Review",
      submittedAt: "Just now",
      adminReviewer: `Build-X ${guidanceDept} Admin Review Team`,
    };

    onSubmitGuidance(ticket);
  };

  const stepsList =
    mode === "complete"
      ? [
          { num: "1", label: "Project Identity & Stack" },
          { num: "2", label: "Problem & Abstract" },
          { num: "3", label: "Team Attribution" },
          { num: "4", label: "Media & Verification" },
        ]
      : [
          { num: "1", label: "Student Credentials" },
          { num: "2", label: "Prototype Context" },
          { num: "3", label: "Technical Bottleneck" },
        ];

  return (
    <div className="min-h-screen bg-[#F3F7FC] pb-16">
      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-[#0B162C] via-[#003194] to-[#0055F5] px-4 py-8 text-white sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1380px] flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-blue-100">
              <Sparkles className="h-3.5 w-3.5" />
              {mode === "complete"
                ? editingProject
                  ? `Editing: ${editingProject.title}`
                  : "Complete Project Submission"
                : "Project Guidance Desk"}
            </span>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
              {mode === "complete"
                ? "Upload & Verify Your Campus Project"
                : "Request Technical Guidance from Admins"}
            </h1>
            <p className="max-w-2xl text-sm text-blue-100/90">
              {mode === "complete"
                ? "Publish working prototypes to the Build-X directory for Admin Verification, or save a draft anytime."
                : "Stuck on model latency, circuit stability, or architecture? Describe your blocker and attach logs for administrator feedback."}
            </p>
          </div>

          {/* Top Dual Mode Switcher */}
          <div className="inline-flex shrink-0 items-center self-start rounded-2xl border border-white/20 bg-white/15 p-1.5 backdrop-blur-md md:self-center">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                onSwitchMode("complete");
              }}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                mode === "complete"
                  ? "bg-white text-[#0055F5] shadow-md"
                  : "text-white hover:bg-white/10"
              }`}
            >
              <UploadCloud className="h-4 w-4" />
              <span>Complete Project</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                onSwitchMode("guidance");
              }}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                mode === "guidance"
                  ? "bg-white text-[#0055F5] shadow-md"
                  : "text-white hover:bg-white/10"
              }`}
            >
              <HelpCircle className="h-4 w-4" />
              <span>Request Guidance</span>
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-7 px-4 pt-7 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Sidebar Stepper & Pro Tip */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_20px_rgba(11,16,38,0.03)]">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Workflow Checklist
              </p>
              <h2 className="font-display mt-1 text-lg font-bold text-[#0B1026]">
                {mode === "complete" ? "Submission Steps" : "Guidance Steps"}
              </h2>
            </div>

            <div className="space-y-3">
              {stepsList.map((s) => (
                <div
                  key={s.num}
                  className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-[#F8FBFF] p-3"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#0055F5] text-xs font-bold text-white tabular-nums">
                    {s.num}
                  </span>
                  <span className="text-xs font-bold text-[#0B1026]">{s.label}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-2xl border border-[#DCE1FF] bg-[#EBF3FF] p-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0055F5]">
                <Lightbulb className="h-4 w-4" />
                <span>Admin Pro Tip</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700">
                {mode === "complete"
                  ? "Projects with clear problem statements, architecture tags, and live repository links receive Admin Verification 2x faster."
                  : "Include error logs, latency metrics, or circuit schematics so Build-X administrators can give actionable feedback on the first reply."}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(mode === "complete" ? "my-projects" : "guidance-requests")}
              className="w-full cursor-pointer rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200"
            >
              {mode === "complete" ? "View My Projects" : "View My Guidance Tickets"}
            </button>
          </div>
        </aside>

        {/* Main Form Column */}
        <div className="lg:col-span-8">
          <div className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_20px_rgba(11,16,38,0.03)] sm:p-8">
            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
                {formError}
              </div>
            )}

            {mode === "complete" ? (
              <div className="space-y-6">
                {/* 1. Identity */}
                <div className="space-y-4">
                  <h3 className="font-display border-b border-slate-100 pb-2 text-base font-bold text-[#0B1026]">
                    1. Project Identity &amp; Classification
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Project Title *
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Smart Campus Energy Grid"
                        className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Department
                      </label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d.code} value={d.code}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Category
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <div className="mb-1.5 flex justify-between">
                        <label className="text-xs font-semibold text-slate-700">
                          Short Summary *
                        </label>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {shortDesc.length}/220
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={220}
                        value={shortDesc}
                        onChange={(e) => setShortDesc(e.target.value)}
                        placeholder="One-sentence pitch explaining what your project builds and solves..."
                        className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Problem & Abstract */}
                <div className="space-y-4">
                  <h3 className="font-display border-b border-slate-100 pb-2 text-base font-bold text-[#0B1026]">
                    2. Problem Statement, Abstract &amp; Tech Stack
                  </h3>

                  <div>
                    <div className="mb-1.5 flex justify-between">
                      <label className="text-xs font-semibold text-slate-700">
                        Problem Statement
                      </label>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {problemStatement.length}/600
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={600}
                      value={problemStatement}
                      onChange={(e) => setProblemStatement(e.target.value)}
                      placeholder="What campus or industry pain point does this project address?"
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex justify-between">
                      <label className="text-xs font-semibold text-slate-700">
                        Technical Abstract &amp; Architecture
                      </label>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {abstract.length}/1000
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      maxLength={1000}
                      value={abstract}
                      onChange={(e) => setAbstract(e.target.value)}
                      placeholder="Describe sensors, ML models, APIs, datasets, and benchmarks..."
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                    />
                  </div>

                  {/* Tags */}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Technology Tags (up to 8)
                    </label>
                    <div className="mb-2.5 flex flex-wrap gap-2">
                      {tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#EBF3FF] px-3 py-1 text-xs font-bold text-[#0055F5]"
                        >
                          {t}
                          <button
                            type="button"
                            onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                            className="cursor-pointer hover:text-rose-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddTag();
                          }
                        }}
                        placeholder="Add tech tag (e.g. PyTorch, ESP32, Docker)..."
                        className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs focus:border-[#0055F5] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddTag}
                        className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        Add Tag
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3. Team */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2">
                    <h3 className="font-display text-base font-bold text-[#0B1026]">
                      3. Team Attribution
                    </h3>
                    <div className="inline-flex items-center rounded-xl bg-slate-100 p-1">
                      {(["Individual", "Team"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTeamType(t)}
                          className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                            teamType === t ? "bg-white text-[#0055F5] shadow-xs" : "text-slate-600"
                          }`}
                        >
                          {t === "Team" ? "Team (2–5)" : "Individual"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {teamType === "Team" ? (
                    <div className="space-y-3">
                      {teamMembers.map((member, idx) => (
                        <div
                          key={member.id}
                          className="grid grid-cols-1 items-center gap-2.5 rounded-2xl border border-slate-200/70 bg-[#F8FBFF] p-3 sm:grid-cols-12"
                        >
                          <input
                            type="text"
                            value={member.name}
                            onChange={(e) => handleMemberChange(idx, "name", e.target.value)}
                            placeholder="Student Name"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:col-span-4"
                          />
                          <input
                            type="text"
                            value={member.rollNo}
                            onChange={(e) => handleMemberChange(idx, "rollNo", e.target.value)}
                            placeholder="Roll No"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs uppercase sm:col-span-3"
                          />
                          <input
                            type="text"
                            value={member.role}
                            onChange={(e) => handleMemberChange(idx, "role", e.target.value)}
                            placeholder="Role (e.g. ML Engineer)"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:col-span-4"
                          />
                          <div className="flex justify-end sm:col-span-1">
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(idx)}
                                className="cursor-pointer rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                                aria-label="Remove member"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      {teamMembers.length < 5 && (
                        <button
                          type="button"
                          onClick={handleAddMember}
                          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#0055F5] hover:underline"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Add Team Collaborator ({teamMembers.length}/5)</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-[#F8FBFF] p-4">
                      <Users className="h-5 w-5 text-[#0055F5]" />
                      <div className="text-xs">
                        <p className="font-bold text-[#0B1026]">
                          Individual Submission by {user.name}
                        </p>
                        <p className="text-slate-500">
                          {user.department} · {user.rollNo}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Links & Cover */}
                <div className="space-y-4">
                  <h3 className="font-display border-b border-slate-100 pb-2 text-base font-bold text-[#0B1026]">
                    4. Repository Links &amp; Cover Preview
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        GitHub Repository URL
                      </label>
                      <input
                        type="url"
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                        placeholder="https://github.com/..."
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Deployed Demo URL (optional)
                      </label>
                      <input
                        type="url"
                        value={deployedUrl}
                        onChange={(e) => setDeployedUrl(e.target.value)}
                        placeholder="https://my-build.campus.dev"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-700">
                      Select Cover Media Showcase
                    </label>
                    <div className="grid grid-cols-5 gap-2.5">
                      {presetThumbnails.map((img, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedPresetImg(idx)}
                          className={`h-16 cursor-pointer overflow-hidden rounded-xl border-2 transition-all ${
                            selectedPresetImg === idx
                              ? "border-[#0055F5] ring-2 ring-[#0055F5]/20"
                              : "border-slate-200 opacity-75 hover:opacity-100"
                          }`}
                        >
                          <SafeImage
                            src={img}
                            alt={`Cover option ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => handleProjectSubmit(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-100 px-5 py-3 text-xs font-bold text-[#0B1026] transition-colors hover:bg-slate-200"
                  >
                    <Save className="h-4 w-4" />
                    <span>Save as Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleProjectSubmit(false)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0055F5] px-6 py-3 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition-all hover:bg-[#0043B3]"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Submit for Admin Verification</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Guidance Request Mode */
              <div className="space-y-6">
                <div className="space-y-4">
                  <h3 className="font-display border-b border-slate-100 pb-2 text-base font-bold text-[#0B1026]">
                    1. Student Information (Verified)
                  </h3>
                  <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/70 bg-[#F8FBFF] p-4 sm:grid-cols-3">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400">Student</p>
                      <p className="mt-0.5 text-xs font-bold text-[#0B1026]">{user.name}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400">Roll Number</p>
                      <p className="mt-0.5 text-xs font-bold text-[#0B1026]">{user.rollNo}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400">Email</p>
                      <p className="mt-0.5 truncate text-xs font-bold text-[#0B1026]">
                        {user.email}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-display border-b border-slate-100 pb-2 text-base font-bold text-[#0B1026]">
                    2. Project Details &amp; Admin Routing
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Project / Prototype Title *
                      </label>
                      <input
                        type="text"
                        value={guidanceTitle}
                        onChange={(e) => setGuidanceTitle(e.target.value)}
                        placeholder="e.g. Smart Waste Management — Ultrasonic Sensor Calibration"
                        className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Target Department Panel
                      </label>
                      <select
                        value={guidanceDept}
                        onChange={(e) => setGuidanceDept(e.target.value as DepartmentCode)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d.code} value={d.code}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Technical Domain
                      </label>
                      <select
                        value={guidanceCat}
                        onChange={(e) => setGuidanceCat(e.target.value as ProjectCategory)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-display border-b border-slate-100 pb-2 text-base font-bold text-[#0B1026]">
                    3. Technical Issue Description &amp; Attachments
                  </h3>

                  <div>
                    <div className="mb-1.5 flex justify-between">
                      <label className="text-xs font-semibold text-slate-700">
                        Describe Your Technical Bottleneck *
                      </label>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {issueDescription.length}/1500
                      </span>
                    </div>
                    <textarea
                      rows={5}
                      maxLength={1500}
                      value={issueDescription}
                      onChange={(e) => setIssueDescription(e.target.value)}
                      placeholder="Explain what you tried, error messages, hardware wiring details, or latency bottlenecks..."
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Attach Architecture Diagram, Logs, or Schematic (optional)
                    </label>
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-[#F8FBFF] p-4 transition-colors hover:border-[#0055F5]/50">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0055F5]">
                          <FileUp className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#0B1026]">
                            {attachmentName || "Choose PDF, PNG, or ZIP diagnostic file"}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Max 25 MB · Shared securely with Build-X administrators
                          </p>
                        </div>
                      </div>
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setAttachmentName(file.name);
                        }}
                      />
                      <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0055F5]">
                        Browse
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => handleGuidanceSubmit(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-100 px-5 py-3 text-xs font-bold text-[#0B1026] hover:bg-slate-200"
                  >
                    <Save className="h-4 w-4" />
                    <span>Save Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGuidanceSubmit(false)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0055F5] px-6 py-3 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-[#0043B3]"
                  >
                    <Send className="h-4 w-4" />
                    <span>Submit Guidance Request</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
