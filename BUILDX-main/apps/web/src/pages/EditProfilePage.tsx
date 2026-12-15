import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Save,
  ShieldCheck,
  X,
} from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { DEPARTMENTS } from "../data/taxonomy";
import { DepartmentCode, UserProfile } from "../types";

interface EditProfilePageProps {
  user: UserProfile;
  focusSection?: "profile" | "password";
  onSaveProfile: (updated: UserProfile) => void;
  onChangePassword: () => void;
  onToast: (title: string, description?: string) => void;
}

export const EditProfilePage: React.FC<EditProfilePageProps> = ({
  user,
  focusSection = "profile",
  onSaveProfile,
  onChangePassword,
  onToast,
}) => {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [department, setDepartment] = useState<DepartmentCode>(user.department);
  const [year, setYear] = useState(user.year);
  const [bio, setBio] = useState(user.bio);
  const [githubUrl, setGithubUrl] = useState(user.githubUrl);
  const [linkedinUrl, setLinkedinUrl] = useState(user.linkedinUrl);
  const [portfolioUrl, setPortfolioUrl] = useState(user.portfolioUrl);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [skills, setSkills] = useState<string[]>(user.skills);
  const [skillInput, setSkillInput] = useState("");
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  // Password form
  const [currPw, setCurrPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);

  const passwordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusSection === "password" && passwordRef.current) {
      passwordRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusSection]);

  const avatarOptions = [
    DESIGN_IMAGES.avatars.nikhil,
    DESIGN_IMAGES.avatars.nikhilAlt1,
    DESIGN_IMAGES.avatars.nikhilAlt2,
  ];

  const suggestedSkills = ["PyTorch", "FastAPI", "Kubernetes", "Rust", "ROS2", "Next.js"];

  const addSkill = (value: string) => {
    const clean = value.trim();
    if (!clean || skills.includes(clean)) return;
    setSkills((prev) => [...prev, clean]);
    setSkillInput("");
  };

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) {
      onToast("Missing Fields", "Name and username are required.");
      return;
    }
    onSaveProfile({
      ...user,
      name: name.trim(),
      username: username.trim(),
      department,
      year: year.trim(),
      bio: bio.trim(),
      githubUrl: githubUrl.trim(),
      linkedinUrl: linkedinUrl.trim(),
      portfolioUrl: portfolioUrl.trim(),
      avatarUrl,
      skills,
    });
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currPw || newPw.length < 8) {
      onToast("Weak Password", "New password must be at least 8 characters long.");
      return;
    }
    if (newPw !== confirmPw) {
      onToast("Mismatch", "New password and confirmation do not match.");
      return;
    }
    setCurrPw("");
    setNewPw("");
    setConfirmPw("");
    onChangePassword();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0055F5]">
            <ShieldCheck className="h-4 w-4" />
            Account Settings &amp; Security
          </span>
          <h1 className="font-display mt-1 text-2xl font-extrabold text-[#0B1026] sm:text-3xl">
            Edit Profile &amp; Credentials
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 sm:self-center">
          <CheckCircle2 className="h-4 w-4" />
          Verified Student Account
        </span>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleProfileSave}
        className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-col gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
          <div className="relative h-20 w-20 shrink-0">
            <SafeImage
              src={avatarUrl}
              alt={name}
              className="h-20 w-20 rounded-2xl object-cover ring-4 ring-[#EBF3FF]"
            />
            <button
              type="button"
              onClick={() => setAvatarModalOpen((o) => !o)}
              className="absolute -right-1.5 -bottom-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-[#0055F5] text-white shadow-md"
              aria-label="Change avatar"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1026]">
              Profile Photo &amp; Campus Identity
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Roll No: {user.rollNo} · Verified Email: {user.email}
            </p>
            <button
              type="button"
              onClick={() => setAvatarModalOpen((o) => !o)}
              className="mt-2 cursor-pointer text-xs font-bold text-[#0055F5] hover:underline"
            >
              {avatarModalOpen ? "Close Photo Switcher" : "Switch Student Avatar"}
            </button>
          </div>
        </div>

        {avatarModalOpen && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#DCE1FF] bg-[#F8FBFF] p-4">
            <span className="mr-2 text-xs font-bold text-[#0B1026]">Choose Avatar:</span>
            {avatarOptions.map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setAvatarUrl(url);
                  setAvatarModalOpen(false);
                }}
                className={`h-14 w-14 cursor-pointer overflow-hidden rounded-2xl border-2 ${
                  avatarUrl === url ? "border-[#0055F5]" : "border-transparent"
                }`}
              >
                <SafeImage
                  src={url}
                  alt={`Avatar preset ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Handle / Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Department</label>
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
              Academic Year &amp; Section
            </label>
            <input
              type="text"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Bio &amp; Innovation Focus
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
            />
          </div>
        </div>

        {/* Inline Skills Editor */}
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">Technical Skills</label>
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#EBF3FF] px-3 py-1 text-xs font-bold text-[#0055F5]"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => setSkills((prev) => prev.filter((s) => s !== skill))}
                  className="cursor-pointer hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill(skillInput);
                }
              }}
              placeholder="Add skill..."
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => addSkill(skillInput)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
            {suggestedSkills
              .filter((s) => !skills.includes(s))
              .slice(0, 4)
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addSkill(s)}
                  className="cursor-pointer rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#EBF3FF] hover:text-[#0055F5]"
                >
                  + {s}
                </button>
              ))}
          </div>
        </div>

        {/* Social Links */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-2 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">GitHub URL</label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              LinkedIn URL
            </label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Portfolio URL
            </label>
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0055F5] px-6 py-3 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-[#0043B3]"
          >
            <Save className="h-4 w-4" />
            <span>Save Profile Changes</span>
          </button>
        </div>
      </form>

      {/* Change Password Card */}
      <div
        ref={passwordRef}
        className={`space-y-5 rounded-3xl border bg-white p-6 shadow-xs sm:p-8 ${
          focusSection === "password"
            ? "border-[#0055F5] ring-2 ring-[#0055F5]/15"
            : "border-slate-200/80"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0055F5]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1026]">
                Change Account Password
              </h2>
              <p className="text-xs text-slate-500">
                Use at least 8 characters mixing letters, digits, and symbols.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPw((p) => !p)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0055F5]"
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span>{showPw ? "Hide" : "Show"}</span>
          </button>
        </div>

        <form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Current Password
            </label>
            <input
              type={showPw ? "text" : "password"}
              value={currPw}
              onChange={(e) => setCurrPw(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              New Password
            </label>
            <input
              type={showPw ? "text" : "password"}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="Min. 8 chars"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Confirm Password
            </label>
            <input
              type={showPw ? "text" : "password"}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Repeat new password"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end pt-1 sm:col-span-3">
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-[#0B162C] px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Update Password
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
