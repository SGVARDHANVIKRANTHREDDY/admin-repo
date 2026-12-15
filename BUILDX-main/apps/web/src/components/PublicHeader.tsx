import React, { useState } from "react";
import { Menu, X } from "lucide-react";
import { AppRoute } from "../types";
import { BuildXLogo } from "./BuildXLogo";

interface PublicHeaderProps {
  currentRoute: AppRoute;
  activeAnchor?: string | null;
  onNavigate: (route: AppRoute, options?: { scrollToSection?: string; redirect?: string }) => void;
}

export const PublicHeader: React.FC<PublicHeaderProps> = ({
  currentRoute,
  activeAnchor,
  onNavigate,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks: {
    label: string;
    route: AppRoute;
    section?: string;
    isActive: boolean;
  }[] = [
    {
      label: "Home",
      route: "landing",
      isActive: currentRoute === "landing" && !activeAnchor,
    },
    {
      label: "About",
      route: "landing",
      section: "about",
      isActive: currentRoute === "landing" && activeAnchor === "about",
    },
    {
      label: "Projects",
      route: "landing",
      section: "projects",
      isActive:
        (currentRoute === "landing" && activeAnchor === "projects") || currentRoute === "projects",
    },
    {
      label: "Explore",
      route: "explore",
      isActive: currentRoute === "explore",
    },
    {
      label: "Contact",
      route: "landing",
      section: "contact",
      isActive: currentRoute === "landing" && activeAnchor === "contact",
    },
  ];

  const handleLinkClick = (route: AppRoute, section?: string) => {
    setMobileOpen(false);
    onNavigate(route, { scrollToSection: section });
  };

  const getLinkHref = (route: AppRoute, section?: string) => {
    if (section === "about") return "/about";
    if (section === "projects" || section === "contact") return `/#${section}`;
    if (route === "explore") return "/explore";
    return "/";
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-100 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 md:h-[72px] lg:px-8">
        <BuildXLogo onClick={() => handleLinkClick("landing")} />

        {/* Desktop Nav */}
        <nav className="hidden h-full items-center gap-8 md:flex" aria-label="Public Navigation">
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={getLinkHref(item.route, item.section)}
              onClick={(event) => {
                event.preventDefault();
                handleLinkClick(item.route, item.section);
              }}
              aria-current={item.isActive ? "page" : undefined}
              className={`relative inline-flex h-full cursor-pointer items-center px-0.5 text-[15px] font-semibold whitespace-nowrap transition-colors ${
                item.isActive ? "text-[#0055F5]" : "text-[#334155] hover:text-[#0055F5]"
              }`}
            >
              {item.label}
              {item.isActive && (
                <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-full bg-[#0055F5]" />
              )}
            </a>
          ))}
        </nav>

        {/* Auth Actions */}
        <div className="hidden shrink-0 items-center gap-3 md:flex">
          <button
            type="button"
            onClick={() => onNavigate("login")}
            className={`cursor-pointer rounded-xl border px-5 py-2 text-[14px] font-semibold whitespace-nowrap transition-colors ${
              currentRoute === "login"
                ? "border-[#0055F5] bg-[#EBF3FF] text-[#0055F5]"
                : "border-[#0055F5]/60 bg-white text-[#0B1026] hover:bg-[#F0F6FF] hover:text-[#0055F5]"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => onNavigate("signup")}
            className="cursor-pointer rounded-xl bg-[#0055F5] px-5 py-2 text-[14px] font-semibold whitespace-nowrap text-white shadow-sm shadow-blue-500/20 transition-all hover:bg-[#0043B3]"
          >
            Sign Up
          </button>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="public-mobile-navigation"
          className="cursor-pointer rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle Navigation"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          id="public-mobile-navigation"
          className="space-y-2 border-t border-slate-100 bg-white px-4 py-4 shadow-lg md:hidden"
        >
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={getLinkHref(item.route, item.section)}
              onClick={(event) => {
                event.preventDefault();
                handleLinkClick(item.route, item.section);
              }}
              aria-current={item.isActive ? "page" : undefined}
              className={`block w-full rounded-lg px-3 py-2.5 text-left text-[15px] font-semibold ${
                item.isActive ? "bg-[#EBF3FF] text-[#0055F5]" : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </a>
          ))}
          <div className="flex items-center gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate("login");
              }}
              className="flex-1 rounded-xl border border-[#0055F5]/50 bg-white py-2.5 text-sm font-semibold text-[#0055F5]"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate("signup");
              }}
              className="flex-1 rounded-xl bg-[#0055F5] py-2.5 text-sm font-semibold text-white"
            >
              Sign Up
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
