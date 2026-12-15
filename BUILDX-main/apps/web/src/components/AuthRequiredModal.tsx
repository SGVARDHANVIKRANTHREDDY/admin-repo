import React from "react";
import { Lock, X } from "lucide-react";
import { BuildXLogo } from "./BuildXLogo";

interface AuthRequiredModalProps {
  isOpen: boolean;
  projectTitle?: string;
  onClose: () => void;
  onSignUp: () => void;
  onLogin: () => void;
}

export const AuthRequiredModal: React.FC<AuthRequiredModalProps> = ({
  isOpen,
  projectTitle,
  onClose,
  onSignUp,
  onLogin,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B162C]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-project-heading"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 text-center shadow-2xl shadow-blue-950/20 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 cursor-pointer rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Brand & Lock Emblem */}
        <div className="mb-5 flex flex-col items-center gap-3">
          <BuildXLogo size="sm" />
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DCE1FF] bg-[#EBF3FF] text-[#0055F5] shadow-xs">
            <Lock className="h-6 w-6" />
          </div>
        </div>

        <h2
          id="unlock-project-heading"
          className="font-display text-2xl font-extrabold tracking-tight text-[#0B1026]"
        >
          Unlock the Complete Project
        </h2>

        {projectTitle && (
          <p className="mt-1.5 inline-block rounded-full bg-[#F0F6FF] px-3 py-1 text-xs font-bold text-[#0055F5]">
            {projectTitle}
          </p>
        )}

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Join Build-X to explore complete project details, discover technologies, watch project
          demos and connect with student innovators.
        </p>

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={onSignUp}
            className="w-full cursor-pointer rounded-xl bg-[#0055F5] py-3 text-sm font-bold text-white shadow-md shadow-blue-500/25 transition-all hover:bg-[#0043B3]"
          >
            Sign Up
          </button>

          <button
            type="button"
            onClick={onLogin}
            className="w-full cursor-pointer rounded-xl border border-[#0055F5]/40 bg-white py-3 text-sm font-bold text-[#0055F5] transition-colors hover:bg-[#F0F6FF]"
          >
            Login
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 cursor-pointer text-xs font-semibold text-slate-500 underline-offset-4 hover:text-[#0B1026] hover:underline"
        >
          Continue Browsing
        </button>
      </div>
    </div>
  );
};
