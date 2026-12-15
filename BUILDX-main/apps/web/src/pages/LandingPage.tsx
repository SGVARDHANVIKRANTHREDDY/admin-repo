import React, { useState } from "react";
import {
  ArrowRight,
  Box,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Headphones,
  Lightbulb,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  TrendingUp,
  UploadCloud,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { ProjectResultsState } from "../components/ProjectResultsState";
import { publicSupabase } from "../lib/supabase";
import { AppRoute, Project } from "../types";

interface LandingPageProps {
  projects: Project[];
  projectsLoading: boolean;
  projectsError: string | null;
  onRetryProjects: () => void;
  faqs: { question: string; answer: string }[];
  isAuthenticated: boolean;
  onNavigate: (route: AppRoute, options?: { projectId?: string; scrollToSection?: string }) => void;
  onOpenProject: (project: Project) => void;
  onToast: (title: string, description?: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  projects,
  projectsLoading,
  projectsError,
  onRetryProjects,
  faqs,
  isAuthenticated,
  onNavigate,
  onOpenProject,
  onToast,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [message, setMessage] = useState("");
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      onToast("Missing message", "Please enter your support request.");
      return;
    }
    void (async () => {
      if (!publicSupabase) {
        onToast("Support unavailable", "Supabase is not configured.");
        return;
      }
      const { data: sessionData, error: sessionError } = await publicSupabase.auth.getSession();
      if (sessionError) {
        onToast("Support unavailable", "Your session could not be verified.");
        return;
      }
      const session = sessionData.session;
      if (!session?.user) {
        onToast("Sign in required", "Sign in to submit a campus support ticket.");
        return;
      }
      const { data: ticket, error } = await publicSupabase
        .from("buildx_support_tickets")
        .insert({
          ticket_number: `BX-${new Date().getUTCFullYear()}-${crypto.randomUUID().toUpperCase()}`,
          submitted_by: session.user.id,
          subject: "Public website support request",
          description: message.trim(),
          category: "general",
        })
        .select("ticket_number")
        .single();
      if (error) {
        onToast("Ticket not created", error.message);
        return;
      }
      setSubmittedTicket(ticket.ticket_number);
      onToast("Support ticket created", `Reference: ${ticket.ticket_number}`);
      setMessage("");
    })();
  };
  // Production has no featured flag; show the latest approved public projects.
  const featuredProjects = projects.filter((p) => p.verified).slice(0, 6);

  const journeySteps = [
    {
      title: "Create Account",
      desc: "Sign up with your college email.",
      icon: UserPlus,
      img: DESIGN_IMAGES.step1Account,
      offsetClass: "lg:-translate-y-11",
    },
    {
      title: "Build & Upload",
      desc: "Add your project details — individual or team.",
      icon: UploadCloud,
      img: DESIGN_IMAGES.step2Upload,
      offsetClass: "lg:translate-y-12",
    },
    {
      title: "Get Verified",
      desc: "Our admins review and verify your project.",
      icon: ShieldCheck,
      img: DESIGN_IMAGES.step3Verify,
      offsetClass: "lg:-translate-y-11",
    },
    {
      title: "Showcase & Grow",
      desc: "Get discovered, follow peers, and receive guidance.",
      icon: TrendingUp,
      img: DESIGN_IMAGES.step4Showcase,
      offsetClass: "lg:translate-y-12",
    },
  ];

  return (
    <div className="bg-[#FCFDFE] text-[#0B1026]">
      {/* ========================================================= */}
      {/* COMPONENT 1: HERO SECTION (Matched to Reference Design)   */}
      {/* ========================================================= */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-[#EDF5FE] via-[#F4F8FF] to-white">
        {/* Soft campus architectural wash on right half */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-full opacity-30 lg:w-[60%] lg:opacity-45">
          <SafeImage
            src={DESIGN_IMAGES.heroCampusBuilding}
            alt="Campus Building Background"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#EDF5FE] via-[#EDF5FE]/55 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent" />
        </div>

        <div className="relative z-10 mx-auto max-w-[1280px] px-4 pt-10 pb-12 sm:px-6 lg:px-8 lg:pt-14 lg:pb-14">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-6">
            {/* Left Copy */}
            <div className="space-y-6 lg:col-span-6">
              <h1 className="font-display text-[28px] leading-[1.15] font-extrabold tracking-tight text-[#0C1836] sm:text-[38px] lg:text-[34px] xl:text-[42px]">
                <span className="sm:whitespace-nowrap">Showcase • Collaborate • Build</span>
                <br />
                with <span className="text-[#0055F5]">Build-X</span>
              </h1>

              <p className="max-w-[520px] text-[15px] leading-relaxed text-[#475569] sm:text-[17px]">
                A college project hub to showcase student innovations, discover exciting projects,
                collaborate with peers, and get guidance from admins — all in one place.
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? "projects" : "explore")}
                  className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-[#0055F5] px-7 py-3.5 text-[15px] font-bold text-white shadow-lg shadow-blue-600/25 transition-all hover:bg-[#0043B3]"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Three Horizontal Pillars */}
              <div className="flex flex-wrap items-center gap-5 pt-4 sm:gap-7">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0055F5]">
                    <Box className="h-5 w-5" />
                  </div>
                  <span className="font-display text-[13.5px] leading-tight font-bold text-[#0C1836]">
                    Verified
                    <br />
                    Projects
                  </span>
                </div>

                <div className="hidden h-8 w-px bg-slate-200/90 sm:block" />

                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0055F5]">
                    <Users className="h-5 w-5" />
                  </div>
                  <span className="font-display text-[13.5px] leading-tight font-bold text-[#0C1836]">
                    Student
                    <br />
                    Innovations
                  </span>
                </div>

                <div className="hidden h-8 w-px bg-slate-200/90 sm:block" />

                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0055F5]">
                    <Zap className="h-5 w-5" />
                  </div>
                  <span className="font-display text-[13.5px] leading-tight font-bold text-[#0C1836]">
                    Guidance &amp;
                    <br />
                    Support
                  </span>
                </div>
              </div>
            </div>

            {/* Right Hero Illustration: Three Students + Directional Signpost */}
            <div className="relative flex min-h-[300px] items-end justify-center sm:min-h-[350px] lg:col-span-6 lg:justify-end">
              <div className="relative flex w-full max-w-[590px] items-end justify-center lg:justify-start">
                {/* Three Students Illustration */}
                <SafeImage
                  src={DESIGN_IMAGES.heroStudentsGroup}
                  alt="Build-X Student Innovators"
                  className="relative z-10 -mb-6 max-h-[340px] w-[80%] object-contain drop-shadow-[0_14px_24px_rgba(12,24,54,0.16)] sm:w-[76%] lg:-mb-10"
                />

                {/* Angled Directional Signpost on Right */}
                <div className="relative z-20 mb-4 -ml-6 flex shrink-0 flex-col items-center sm:mb-6 sm:-ml-8">
                  {/* Post pole */}
                  <div className="relative flex flex-col gap-2.5">
                    <div className="pointer-events-none absolute top-2 -bottom-10 left-1/2 w-2.5 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#6B9DFC] to-[#2B5BB8] shadow-inner" />

                    {[
                      {
                        label: "Projects",
                        icon: Box,
                        tilt: "-rotate-3",
                        onClick: () =>
                          onNavigate(
                            isAuthenticated ? "projects" : "landing",
                            isAuthenticated ? undefined : { scrollToSection: "projects" },
                          ),
                      },
                      {
                        label: "Collaboration",
                        icon: Users,
                        tilt: "rotate-1",
                        onClick: () => onNavigate(isAuthenticated ? "following" : "explore"),
                      },
                      {
                        label: "Guidance",
                        icon: Compass,
                        tilt: "-rotate-2",
                        onClick: () => onNavigate(isAuthenticated ? "guidance-request" : "contact"),
                      },
                      {
                        label: "Innovation",
                        icon: Lightbulb,
                        tilt: "rotate-2",
                        onClick: () => onNavigate(isAuthenticated ? "projects" : "explore"),
                      },
                    ].map((sign) => {
                      const Icon = sign.icon;
                      return (
                        <button
                          key={sign.label}
                          type="button"
                          onClick={sign.onClick}
                          className={`relative z-10 ${sign.tilt} flex cursor-pointer items-center gap-2 rounded-xl border border-[#CFE0FC] bg-white/95 py-2 pr-5 pl-3 text-left shadow-[0_6px_16px_rgba(11,22,44,0.1)] backdrop-blur-xs transition-transform hover:scale-105`}
                          style={{
                            clipPath: "polygon(0 0, 88% 0, 100% 50%, 88% 100%, 0 100%)",
                          }}
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EBF3FF] text-[#0055F5]">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="font-display pr-2 text-xs font-bold whitespace-nowrap text-[#0C1836] sm:text-[13px]">
                            {sign.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* COMPONENT 2: HOW BUILD-X WORKS? (Matched to Reference)    */}
      {/* ========================================================= */}
      <section
        id="about"
        className="relative overflow-hidden bg-gradient-to-b from-white via-[#F6FAFF] to-white py-16 lg:py-20"
      >
        {/* Subtle soft cloud blobs matching reference */}
        <div className="pointer-events-none absolute inset-x-0 top-24 bottom-8 opacity-75">
          <div className="relative mx-auto h-full max-w-6xl">
            <div className="absolute top-12 left-8 h-24 w-56 rounded-full bg-[#DCEBFF]/60 blur-2xl" />
            <div className="absolute top-4 left-1/3 h-28 w-72 rounded-full bg-[#E5F1FF]/80 blur-2xl" />
            <div className="absolute top-10 right-24 h-28 w-64 rounded-full bg-[#DCEBFF]/70 blur-2xl" />
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          {/* Header & Compass Rose */}
          <div className="relative mx-auto mb-12 max-w-2xl text-center lg:mb-14">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#0C1836] sm:text-4xl">
              How <span className="text-[#0055F5]">Build-X</span> Works?
            </h2>
            <p className="mt-2 text-[15px] font-medium text-[#64748B]">
              A simple journey from idea to impact.
            </p>

            {/* Compass Rose in Top Right */}
            <div className="absolute top-0 -right-48 hidden h-16 w-16 items-center justify-center opacity-90 lg:flex">
              <svg className="h-full w-full" viewBox="0 0 100 100">
                <polygon fill="#0055F5" points="50,14 56,44 50,50" />
                <polygon fill="#93C5FD" points="50,14 44,44 50,50" />
                <polygon fill="#93C5FD" points="50,86 56,56 50,50" />
                <polygon fill="#0055F5" points="50,86 44,56 50,50" />
                <polygon fill="#0055F5" points="86,50 56,56 50,50" />
                <polygon fill="#93C5FD" points="86,50 56,44 50,50" />
                <polygon fill="#0055F5" points="14,50 44,44 50,50" />
                <polygon fill="#93C5FD" points="14,50 44,56 50,50" />
                <text fill="#0C1836" fontSize="11" fontWeight="800" x="46" y="10">
                  N
                </text>
                <text fill="#0C1836" fontSize="11" fontWeight="800" x="89" y="54">
                  E
                </text>
                <text fill="#0C1836" fontSize="11" fontWeight="800" x="47" y="98">
                  S
                </text>
                <text fill="#0C1836" fontSize="11" fontWeight="800" x="2" y="54">
                  W
                </text>
              </svg>
            </div>
          </div>

          {/* Journey Flow Canvas */}
          <div className="relative py-6 lg:py-16">
            {/* Curved Dashed Snake Journey Path (Desktop) */}
            <svg
              className="pointer-events-none absolute inset-x-0 top-4 hidden h-60 w-full lg:block"
              viewBox="0 0 1200 240"
              fill="none"
              preserveAspectRatio="none"
            >
              <path
                d="M 95 145 C 175 145, 205 42, 300 42 C 395 42, 415 198, 505 198 C 595 198, 615 42, 705 42 C 795 42, 815 198, 905 198 C 990 198, 1025 110, 1102 96"
                stroke="#0055F5"
                strokeOpacity="0.65"
                strokeWidth="2.75"
                strokeDasharray="7 7"
                strokeLinecap="round"
              />
              <polygon points="1112,94 1096,87 1099,103" fill="#0055F5" />
            </svg>

            <div className="relative z-10 grid grid-cols-1 items-center gap-5 sm:grid-cols-2 lg:grid-cols-6 lg:gap-4">
              {/* Origin: Start Your Journey + Student with Laptop */}
              <div className="flex flex-col items-center text-center">
                <div className="relative mb-2">
                  <span className="inline-block rounded-lg bg-[#156570] px-3.5 py-1.5 text-[11px] leading-tight font-bold text-white shadow-md">
                    Start
                    <br />
                    Your Journey
                  </span>
                </div>
                <div className="flex h-24 w-28 items-center justify-center overflow-hidden rounded-2xl">
                  <SafeImage
                    src={DESIGN_IMAGES.studentLaptop}
                    alt="Student starting project journey"
                    className="h-full w-full object-contain drop-shadow-md"
                  />
                </div>
              </div>

              {/* 4 Floating Milestone Cards with Top Blue Map Pins */}
              {journeySteps.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.title}
                    className={`relative rounded-2xl border border-[#E2ECFA] bg-white p-4 shadow-[0_10px_28px_rgba(0,68,191,0.07)] transition-all hover:shadow-[0_14px_34px_rgba(0,85,245,0.12)] ${step.offsetClass}`}
                  >
                    {/* Map Pin Badge Perched on Top */}
                    <div className="absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#0055F5] text-white shadow-md ring-4 shadow-blue-600/30 ring-white">
                      <MapPin className="h-4 w-4" />
                    </div>

                    <div className="flex items-start gap-3 pt-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0055F5]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-[13.5px] leading-snug font-bold text-[#0C1836]">
                          {step.title}
                        </h3>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
                          {step.desc}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Destination: Mountain Peak + Build & Innovate Badge */}
              <div className="flex flex-col items-center text-center">
                <div className="flex h-24 w-32 items-center justify-center">
                  <SafeImage
                    src={DESIGN_IMAGES.trophyMountain}
                    alt="Build and Innovate Summit"
                    className="h-full w-full object-contain drop-shadow-md"
                  />
                </div>
                <div className="font-display -mt-3 rounded-xl border border-[#FCD34D] bg-[#FEF3C7] px-4 py-1.5 text-xs leading-tight font-extrabold text-[#78350F] shadow-sm">
                  Build
                  <br />
                  &amp; Innovate
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* SECTION 3: TOP STUDENT PROJECTS (6 Verified Cards, 3x2)   */}
      {/* ========================================================= */}
      <section
        id="projects"
        className="scroll-mt-20 border-y border-slate-100 bg-[#F8FBFF] py-16 lg:py-20"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          {/* Header with Vertical Accent Bar */}
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="flex items-center gap-3">
                <span className="h-8 w-1.5 rounded-full bg-[#0055F5]" />
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0C1836] sm:text-3xl">
                  Approved Projects
                </h2>
              </div>
              <p className="mt-1.5 pl-4 text-sm font-medium text-slate-500 sm:text-[15px]">
                Projects approved for public viewing.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? "projects" : "explore")}
              className="inline-flex cursor-pointer items-center gap-1.5 self-start text-sm font-bold text-[#0055F5] hover:text-[#0043B3] sm:self-end"
            >
              <span>View All Projects</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* 3 x 2 Desktop Grid — Equal Card Widths & Heights */}
          {projectsLoading || projectsError || featuredProjects.length === 0 ? (
            <ProjectResultsState
              loading={projectsLoading}
              error={projectsError}
              onRetry={onRetryProjects}
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredProjects.map((project) => (
                <article
                  key={project.id}
                  onClick={() => onOpenProject(project)}
                  className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(12,24,54,0.04)] transition-all hover:border-[#0055F5]/40 hover:shadow-xl hover:shadow-blue-900/8"
                >
                  {/* Thumbnail + Category + Verified Badge */}
                  <div className="relative h-48 shrink-0 overflow-hidden bg-slate-100">
                    <SafeImage
                      src={project.images[0]}
                      alt={project.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/95 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verified
                    </span>
                    <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#0C1836] shadow-sm backdrop-blur-xs">
                      {project.category}
                    </span>
                  </div>
                  {/* Body */}
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0C1836] transition-colors group-hover:text-[#0055F5]">
                        {project.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600">
                        {project.shortDesc}
                      </p>
                    </div>

                    {/* Author, Dept Badge & View Project Action */}
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <SafeImage
                          src={project.authorAvatar ?? ""}
                          alt={project.uploadedBy ?? ""}
                          className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                        />
                        <span className="truncate text-xs font-semibold text-slate-700">
                          {project.uploadedBy ? `By ${project.uploadedBy}` : null}
                        </span>
                        <span className="shrink-0 rounded-md bg-[#EBF3FF] px-2 py-0.5 text-[10px] font-extrabold text-[#0055F5]">
                          {project.department ?? null}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenProject(project);
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-bold whitespace-nowrap text-[#0055F5] hover:text-[#0043B3]"
                      >
                        <span>View Project</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Prominent Explore All Projects CTA below 6 cards */}
          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? "projects" : "explore")}
              className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-[#0055F5] px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-[#0043B3]"
            >
              <span>{isAuthenticated ? "View All Projects" : "Explore All Projects"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* SECTION 4: EXPLORE CALLOUT BANNER                         */}
      {/* ========================================================= */}
      <section className="bg-white py-14">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="relative flex flex-col items-center justify-between gap-8 overflow-hidden rounded-3xl border border-[#CFE3FC] bg-gradient-to-r from-[#D9EBFF] via-[#E5F2FF] to-[#F0F7FF] px-7 py-9 shadow-sm sm:px-12 sm:py-11 md:flex-row">
            <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-white/80 bg-white/70 p-2 shadow-xs sm:h-28 sm:w-28">
                <SafeImage
                  src={DESIGN_IMAGES.graduationCapBooks}
                  alt="Explore Campus Projects"
                  className="h-full w-full object-contain drop-shadow-sm"
                />
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0C1836] sm:text-3xl">
                  Want to explore more projects?
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                  Discover a wide range of verified student projects, innovations, and ideas from
                  across departments.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? "projects" : "explore")}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0055F5] px-7 py-3.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition-all hover:bg-[#0043B3]"
            >
              <span>{isAuthenticated ? "Browse Projects" : "Explore Projects"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* SECTION 5: CONTACT & CAMPUS SUPPORT (ABOVE FOOTER)        */}
      {/* ========================================================= */}
      <section
        id="contact"
        className="scroll-mt-20 border-t border-slate-200/70 bg-gradient-to-b from-[#F4F8FF] to-[#EAF3FF] py-16 lg:py-20"
      >
        <div className="mx-auto max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
          {/* Section Header & Quick Stats */}
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE1FF] bg-white px-3 py-1 text-xs font-bold text-[#0055F5] shadow-xs">
                <Headphones className="h-3.5 w-3.5" />
                Campus Support &amp; Project Guidance Desk
              </span>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#0C1836] sm:text-4xl">
                Get in Touch with <span className="text-[#0055F5]">Build-X</span> Administrators
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                Questions about Admin Verification, lab equipment access, hackathon submissions, or
                project guidance requests? Reach our campus team directly.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
            {/* Left Support Info & FAQs */}
            <div className="space-y-6 lg:col-span-5">
              {/* FAQs */}
              <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h3 className="font-display text-lg font-bold text-[#0B1026]">
                  Frequently Asked Questions
                </h3>
                <div className="space-y-2.5">
                  {faqs.length === 0 ? (
                    <p className="text-sm text-slate-600">
                      FAQs are unavailable because production has no FAQ table.
                    </p>
                  ) : null}
                  {faqs.map((faq, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div
                        key={faq.question}
                        className="overflow-hidden rounded-2xl border border-slate-200/80"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 bg-[#F8FBFF] px-4 py-3 text-left hover:bg-[#F0F6FF]"
                        >
                          <span className="text-xs font-bold text-[#0B1026]">{faq.question}</span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="border-t border-slate-100 bg-white px-4 py-3 text-xs leading-relaxed text-slate-600">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Message Form & Campus Map Banner */}
            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-extrabold text-[#0B1026]">
                      Send us a Message
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Creates a tracked campus support ticket with instant confirmation.
                    </p>
                  </div>
                  <MessageSquare className="h-6 w-6 text-[#0055F5]" />
                </div>

                {submittedTicket && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      <div>
                        <p className="text-xs font-bold text-emerald-900">
                          Ticket {submittedTicket} Received!
                        </p>
                        <p className="text-xs text-emerald-700">
                          Your request was saved as a support ticket.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Message
                    </label>
                    <textarea
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Describe your support request..."
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0055F5] px-6 py-3 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-[#0043B3]"
                  >
                    <Send className="h-4 w-4" />
                    <span>Submit Support Message</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
