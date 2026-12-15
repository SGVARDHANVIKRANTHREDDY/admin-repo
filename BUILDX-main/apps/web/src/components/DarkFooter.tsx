import React from "react";
import { Github, Globe, Linkedin, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { AppRoute } from "../types";
import { BuildXLogo } from "./BuildXLogo";

interface DarkFooterProps {
  isAuthenticated: boolean;
  onNavigate: (route: AppRoute, options?: { scrollToSection?: string }) => void;
  onToast: (title: string, description?: string) => void;
}

export const DarkFooter: React.FC<DarkFooterProps> = ({ isAuthenticated, onNavigate, onToast }) => {
  return (
    <footer className="border-t border-slate-800/80 bg-[#0B162C] text-slate-300">
      <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand */}
          <div className="space-y-4 md:col-span-4">
            <BuildXLogo
              variant="dark"
              onClick={() => onNavigate(isAuthenticated ? "dashboard" : "landing")}
            />
            <p className="max-w-xs text-sm leading-relaxed text-slate-400">
              A college project platform to showcase, discover, collaborate and grow student
              innovations with Build-X admin verification and project guidance.
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-800/70 px-3 py-1.5 text-xs text-slate-300">
              <ShieldCheck className="h-4 w-4 text-[#5A9BFF]" />
              <span>Admin-Verified Student Repository</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3 md:col-span-2">
            <h4 className="font-display text-sm font-semibold tracking-wide text-white uppercase">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? "dashboard" : "landing")}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  Home
                </button>
              </li>
              {!isAuthenticated && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate("landing", { scrollToSection: "about" })}
                    className="cursor-pointer transition-colors hover:text-white"
                  >
                    About
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() =>
                    isAuthenticated
                      ? onNavigate("projects")
                      : onNavigate("landing", { scrollToSection: "projects" })
                  }
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  Projects
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("contact")}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  Contact
                </button>
              </li>
            </ul>
          </div>

          {/* Platform / Student Hub */}
          <div className="space-y-3 md:col-span-3">
            <h4 className="font-display text-sm font-semibold tracking-wide text-white uppercase">
              {isAuthenticated ? "Student Hub" : "Discover"}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? "projects" : "explore")}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  {isAuthenticated ? "Browse Projects" : "Explore Projects"}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? "upload" : "signup")}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  Upload Project
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? "guidance-request" : "login")}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  Request Guidance
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    onToast(
                      "Admin Verification Policy",
                      "All Build-X submissions are reviewed and verified by Build-X Administrators each semester.",
                    )
                  }
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  Verification Policy
                </button>
              </li>
            </ul>
          </div>

          {/* Contact Us */}
          <div className="space-y-3 md:col-span-3">
            <h4 className="font-display text-sm font-semibold tracking-wide text-white uppercase">
              Contact Us
            </h4>
            <div className="space-y-2.5 text-sm text-slate-400">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#5A9BFF]" />
                <span>buildx-support@svce.edu.in</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#5A9BFF]" />
                <span>+91 9391353310</span>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#5A9BFF]" />
                <span>Sri Venkateswara College of Engineering, Tirupati</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5 pt-2">
              {[
                { icon: Github, label: "GitHub Organization" },
                { icon: Linkedin, label: "Campus LinkedIn" },
                { icon: Globe, label: "Campus Portal" },
              ].map(({ icon: Icon, label }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onToast(label, "Opened campus link preview inside Build-X.")}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-slate-800/80 text-slate-300 transition-colors hover:bg-[#0055F5] hover:text-white"
                  aria-label={label}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} Build-X Innovation Hub. Built for student creators.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() =>
                onToast(
                  "Privacy Policy",
                  "Student project metadata is shared strictly within verified campus networks.",
                )
              }
              className="cursor-pointer transition-colors hover:text-white"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() =>
                onToast(
                  "Campus Terms",
                  "Projects remain the intellectual property of their student creators.",
                )
              }
              className="cursor-pointer transition-colors hover:text-white"
            >
              Terms
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
