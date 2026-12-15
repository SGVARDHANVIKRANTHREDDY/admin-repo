import React, { useState } from "react";
import {
  BarChart3,
  Code2,
  Eye,
  EyeOff,
  IdCard,
  Info,
  Lock,
  Mail,
  Rocket,
  User,
  Users,
} from "lucide-react";
import { DEPARTMENTS } from "../data/taxonomy";
import { AppRoute, DepartmentCode } from "../types";

const AUTH_STUDENTS_ASSET = "/assets/aistudio/students_group_alt_a96e9520.png";
const AUTH_CAMPUS_ASSET = "/assets/aistudio/campus_building_landscape_30d37c21.png";

interface AuthSuitePageProps {
  mode: "login" | "signup";
  redirectTarget?: string | null;
  onAuthenticate: (payload: {
    mode: "login" | "signup";
    name?: string;
    email: string;
    password?: string;
    department?: DepartmentCode;
    rollNo?: string;
    phone?: string;
    year?: string;
  }) => void;
  onEmailOtp: (email: string, shouldCreateUser: boolean) => void;
  onSwitchMode: (mode: "login" | "signup") => void;
  onNavigate: (route: AppRoute) => void;
}

export const AuthSuitePage: React.FC<AuthSuitePageProps> = ({
  mode,
  redirectTarget,
  onAuthenticate,
  onEmailOtp,
  onSwitchMode,
  onNavigate,
}) => {
  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Sign Up state
  const [fullName, setFullName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [branch, setBranch] = useState<DepartmentCode | "">("");
  const [year, setYear] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loginFeatures = [
    { label: "Showcase Projects", icon: Code2 },
    { label: "Collaborate with Peers", icon: Users },
    { label: "Get Guidance from Admins", icon: Rocket },
    { label: "Build Your Portfolio", icon: BarChart3 },
  ];

  const signupFeatures = [
    { label: "Upload Your Projects", icon: Code2 },
    { label: "Work in Teams", icon: Users },
    { label: "Get Guidance from Admins", icon: Rocket },
    { label: "Show Your Skills", icon: BarChart3 },
  ];

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setErrorMsg("Please enter your college email and password.");
      return;
    }
    onAuthenticate({ mode: "login", email: loginEmail.trim(), password: loginPassword });
  };

  const handleSignUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (
      !fullName.trim() ||
      !rollNo.trim() ||
      !signupEmail.trim() ||
      !phoneNumber.trim() ||
      !branch ||
      !year
    ) {
      setErrorMsg("Please complete all required student details.");
      return;
    }
    if (!signupEmail.toLowerCase().endsWith("@svce.edu.in")) {
      setErrorMsg("Please use a valid @svce.edu.in college email.");
      return;
    }
    if (signupPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }
    if (signupPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please re-enter your password.");
      return;
    }
    onAuthenticate({
      mode: "signup",
      name: fullName.trim(),
      rollNo: rollNo.trim().toUpperCase(),
      email: signupEmail.trim(),
      password: signupPassword,
      phone: phoneNumber.trim(),
      department: branch as DepartmentCode,
      year,
    });
  };

  const isLogin = mode === "login";
  const features = isLogin ? loginFeatures : signupFeatures;

  return (
    <div className="relative flex min-h-[calc(100vh-72px)] flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#EAF4FF] via-[#E5F1FF] to-[#D6E8FE]">
      {/* Soft Illustrated Sky Clouds Backdrop (Matches Reference Canvas) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 -left-24 h-[460px] w-[460px] rounded-full bg-white/40 blur-3xl" />
        <div className="absolute top-12 right-10 h-[520px] w-[520px] rounded-full bg-[#CFE4FF]/50 blur-3xl" />
        {/* Soft lower cloud bank behind campus */}
        <svg
          className="absolute bottom-[110px] left-0 h-[210px] w-full text-white/65"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
          fill="currentColor"
        >
          <path d="M0,165 C90,125 180,115 270,138 C345,75 470,68 565,120 C650,92 750,98 830,136 C930,84 1070,86 1165,134 C1255,104 1360,110 1440,142 L1440,220 L0,220 Z" />
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-[120px] bg-gradient-to-t from-[#C7DFFE]/70 to-transparent" />
      </div>

      {/* Main Two-Column Auth Container */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1160px] flex-1 grid-cols-1 items-stretch gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
        {/* =============================================================== */}
        {/* LEFT COLUMN: Branding, 4 Icon Features & Bottom Campus/Students */}
        {/* =============================================================== */}
        <div className="relative flex flex-col justify-between pt-8 lg:col-span-5 lg:pt-12">
          {/* Top Heading & 4 Feature Items */}
          <div className="relative z-20 space-y-4">
            {isLogin ? (
              <>
                <h1 className="font-display text-[40px] leading-[1.08] font-extrabold tracking-tight text-[#0B1026] sm:text-[46px]">
                  Welcome to
                  <br />
                  <span className="text-[#0055F5]">Build-X</span>
                </h1>
                <p className="max-w-[330px] text-[15.5px] leading-relaxed text-[#334155]">
                  A space for college students to showcase, build, and grow innovative projects.
                </p>
              </>
            ) : (
              <>
                <h1 className="font-display text-[38px] leading-[1.1] font-extrabold tracking-tight text-[#0B1026] sm:text-[44px]">
                  Join <span className="text-[#0055F5]">Build-X</span>
                </h1>
                <p className="max-w-[330px] text-[15.5px] leading-relaxed text-[#334155]">
                  Create your account and be a part of a community that builds, learns, and
                  innovates together.
                </p>
              </>
            )}

            {/* 4 Clean Icon-Tile Feature Rows (Exact Reference Styling) */}
            <div className="space-y-3.5 pt-3">
              {features.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white bg-white text-[#0055F5] shadow-[0_6px_16px_rgba(0,85,245,0.10)]">
                      <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
                    </div>
                    <span className="font-display text-[15px] font-bold tracking-[-0.01em] text-[#0B1026]">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom-Anchored Campus Building + Exact 3-Student Illustration */}
          <div className="relative mt-10 flex min-h-[250px] items-end justify-center sm:min-h-[295px] lg:mt-6 lg:justify-start">
            {/* Crisp Campus Building Cutout Rising Behind the Students */}
            <img
              src={AUTH_CAMPUS_ASSET}
              alt="Build-X Campus Building"
              className="pointer-events-none absolute bottom-0 -left-8 z-0 h-auto w-[124%] max-w-[590px] object-contain object-bottom opacity-95 select-none sm:-left-12 sm:w-[134%] lg:-left-14 lg:w-[144%]"
            />

            {/* Exact 3-Student Cutout Anchored Flush to Bottom */}
            <img
              src={AUTH_STUDENTS_ASSET}
              alt="Build-X College Students"
              className="relative z-10 block h-auto w-[86%] max-w-[420px] object-contain object-bottom drop-shadow-[0_12px_22px_rgba(11,22,44,0.16)] select-none sm:w-[82%] lg:w-[96%]"
            />
          </div>
        </div>

        {/* =============================================================== */}
        {/* RIGHT COLUMN: Pure White Elevated Auth Form Card                */}
        {/* =============================================================== */}
        <div className="relative z-20 flex items-center justify-center py-8 lg:col-span-7 lg:justify-end lg:py-10">
          <div
            className={`w-full ${
              isLogin ? "max-w-[480px] p-7 sm:p-10" : "max-w-[540px] p-7 sm:p-9"
            } rounded-[26px] border border-white/90 bg-white shadow-[0_24px_60px_-14px_rgba(0,68,179,0.14)]`}
          >
            {redirectTarget && (
              <div className="mb-4 rounded-xl border border-[#DCE1FF] bg-[#EBF3FF] px-3.5 py-2.5 text-xs font-semibold text-[#0055F5]">
                {isLogin ? "Sign in" : "Create your account"} to unlock the selected project
                details.
              </div>
            )}

            {errorMsg && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {errorMsg}
              </div>
            )}

            {isLogin ? (
              /* ---------------- SIGN IN CARD ---------------- */
              <div>
                <div className="mb-6">
                  <h2 className="font-display text-[28px] leading-snug font-extrabold tracking-tight text-[#0B1026] sm:text-[32px]">
                    Sign In to <span className="text-[#0055F5]">Build-X</span>
                  </h2>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">
                    Continue to explore, upload and manage your projects.
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  {/* Email */}
                  <div>
                    <label
                      htmlFor="login-email"
                      className="mb-1.5 flex items-center gap-2 text-[13.5px] font-bold text-[#0B1026]"
                    >
                      <Mail className="h-4 w-4 text-[#1E293B]" />
                      <span>Email</span>
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Enter your college email"
                      className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-[14.5px] text-[#0B1026] placeholder-slate-400 transition-all focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1.5 flex items-center gap-2 text-[13.5px] font-bold text-[#0B1026]"
                    >
                      <Lock className="h-4 w-4 text-[#1E293B]" />
                      <span>Password</span>
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="login-password"
                        type={showLoginPw ? "text" : "password"}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 pr-11 text-[14.5px] text-[#0B1026] placeholder-slate-400 transition-all focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPw((v) => !v)}
                        className="absolute right-3.5 cursor-pointer text-slate-500 hover:text-[#0055F5]"
                        aria-label="Toggle password visibility"
                      >
                        {showLoginPw ? (
                          <EyeOff className="h-[18px] w-[18px]" />
                        ) : (
                          <Eye className="h-[18px] w-[18px]" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Remember Me & Forgot Password */}
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 accent-[#0055F5]"
                      />
                      <span className="text-[13.5px] font-medium text-slate-700">Remember me</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => onNavigate("contact")}
                      className="cursor-pointer text-[13.5px] font-semibold text-[#0055F5] underline underline-offset-2 hover:text-[#0043B3]"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {/* Primary Sign In */}
                  <button
                    type="submit"
                    className="mt-2 h-12 w-full cursor-pointer rounded-xl bg-[#0055F5] text-[15px] font-bold text-white shadow-[0_10px_22px_-6px_rgba(0,85,245,0.5)] transition-all hover:bg-[#0044CC]"
                  >
                    Sign In
                  </button>

                  {/* Divider */}
                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-xs">
                      <span className="bg-white px-3.5 font-medium text-slate-400">or</span>
                    </div>
                  </div>

                  {/* Secondary Sign in with Email */}
                  <button
                    type="button"
                    onClick={() => onEmailOtp(loginEmail.trim(), false)}
                    className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#1E3A8A]/45 bg-white text-[14.5px] font-bold text-[#0B1026] transition-colors hover:border-[#0055F5] hover:bg-[#F0F6FF]"
                  >
                    <Mail className="h-[18px] w-[18px] text-[#0055F5]" />
                    <span>Sign in with Email</span>
                  </button>
                </form>

                <p className="mt-7 text-center text-[13.5px] text-slate-700">
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      onSwitchMode("signup");
                    }}
                    className="ml-1 cursor-pointer font-bold text-[#0055F5] hover:underline"
                  >
                    Sign Up
                  </button>
                </p>
              </div>
            ) : (
              /* ---------------- SIGN UP CARD ---------------- */
              <div>
                <div className="mb-5">
                  <h2 className="font-display text-[27px] leading-snug font-extrabold tracking-tight text-[#0B1026] sm:text-[30px]">
                    Create Your Account
                  </h2>
                  <p className="mt-1 text-[14px] leading-relaxed text-slate-600">
                    Sign up with your college details to get started with Build-X.
                  </p>
                </div>

                <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
                  {/* Full Name & Roll Number */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="signup-fullname"
                        className="mb-1.5 block text-[13px] font-bold text-[#0B1026]"
                      >
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <User className="absolute left-3.5 h-4 w-4 text-slate-400" />
                        <input
                          id="signup-fullname"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-3 pl-10 text-[13.5px] text-[#0B1026] placeholder-slate-400 focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="signup-roll"
                        className="mb-1.5 block text-[13px] font-bold text-[#0B1026]"
                      >
                        Roll Number <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <IdCard className="absolute left-3.5 h-4 w-4 text-slate-400" />
                        <input
                          id="signup-roll"
                          type="text"
                          value={rollNo}
                          onChange={(e) => setRollNo(e.target.value)}
                          placeholder="Enter roll number"
                          className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-3 pl-10 text-[13.5px] text-[#0B1026] uppercase placeholder-slate-400 focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-phone"
                      className="mb-1.5 block text-[13px] font-bold text-[#0B1026]"
                    >
                      Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="signup-phone"
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-[13.5px] text-[#0B1026] placeholder-slate-400 focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label
                      htmlFor="signup-email"
                      className="mb-1.5 block text-[13px] font-bold text-[#0B1026]"
                    >
                      Email <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <Mail className="absolute left-3.5 h-4 w-4 text-slate-400" />
                      <input
                        id="signup-email"
                        type="email"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="Enter your college email"
                        className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-4 pl-10 text-[13.5px] text-[#0B1026] placeholder-slate-400 focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Branch & Year */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="signup-branch"
                        className="mb-1.5 block text-[13px] font-bold text-[#0B1026]"
                      >
                        Branch <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="signup-branch"
                        value={branch}
                        onChange={(e) => setBranch(e.target.value as DepartmentCode)}
                        className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[13.5px] text-slate-700 focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      >
                        <option value="">Select branch</option>
                        {DEPARTMENTS.map((d) => (
                          <option key={d.code} value={d.code}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="signup-year"
                        className="mb-1.5 block text-[13px] font-bold text-[#0B1026]"
                      >
                        Year <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="signup-year"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[13.5px] text-slate-700 focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      >
                        <option value="">Select year</option>
                        <option value="1st Year">1st Year</option>
                        <option value="2nd Year">2nd Year</option>
                        <option value="3rd Year">3rd Year</option>
                        <option value="4th Year">4th Year</option>
                      </select>
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <label
                      htmlFor="signup-password"
                      className="mb-1.5 block text-[13px] font-bold text-[#0B1026]"
                    >
                      Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="absolute left-3.5 h-4 w-4 text-slate-400" />
                      <input
                        id="signup-password"
                        type={showSignupPw ? "text" : "password"}
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="Create a password"
                        minLength={6}
                        className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-10 pl-10 text-[13.5px] text-[#0B1026] placeholder-slate-400 focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPw((v) => !v)}
                        className="absolute right-3.5 cursor-pointer text-slate-500 hover:text-[#0055F5]"
                        aria-label="Toggle password visibility"
                      >
                        {showSignupPw ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Re-enter Password */}
                  <div>
                    <label
                      htmlFor="signup-confirm-password"
                      className="mb-1.5 block text-[13px] font-bold text-[#0B1026]"
                    >
                      Re-enter Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="absolute left-3.5 h-4 w-4 text-slate-400" />
                      <input
                        id="signup-confirm-password"
                        type={showConfirmPw ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm your password"
                        className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-10 pl-10 text-[13.5px] text-[#0B1026] placeholder-slate-400 focus:border-[#0055F5] focus:bg-white focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((v) => !v)}
                        className="absolute right-3.5 cursor-pointer text-slate-500 hover:text-[#0055F5]"
                        aria-label="Toggle confirm password visibility"
                      >
                        {showConfirmPw ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Primary Sign Up */}
                  <button
                    type="submit"
                    className="mt-1 h-11 w-full cursor-pointer rounded-xl bg-[#0055F5] text-[14.5px] font-bold text-white shadow-[0_10px_22px_-6px_rgba(0,85,245,0.5)] transition-all hover:bg-[#0044CC]"
                  >
                    Sign Up
                  </button>

                  {/* Divider */}
                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-xs">
                      <span className="bg-white px-3.5 font-medium text-slate-400">or</span>
                    </div>
                  </div>

                  {/* Secondary Sign up with College Email */}
                  <button
                    type="button"
                    onClick={() => onEmailOtp(signupEmail.trim(), true)}
                    className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#1E3A8A]/45 bg-white text-[13.5px] font-bold text-[#0B1026] transition-colors hover:border-[#0055F5] hover:bg-[#F0F6FF]"
                  >
                    <Mail className="h-4 w-4 text-[#0055F5]" />
                    <span>Sign up with College Email</span>
                  </button>
                </form>

                {/* College Email Notice */}
                <div className="mt-4 flex items-center gap-2 px-0.5 text-[12px] leading-snug text-slate-600">
                  <Info className="h-4 w-4 shrink-0 text-[#0055F5]" />
                  <span>Only college email IDs are allowed (e.g., student@college.edu.in).</span>
                </div>

                <p className="mt-4 text-center text-[13.5px] text-slate-700">
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      onSwitchMode("login");
                    }}
                    className="ml-1 cursor-pointer font-bold text-[#0055F5] hover:underline"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
