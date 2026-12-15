import React from "react";
import {
  FolderGit2,
  KeyRound,
  LogOut,
  MessageSquareMore,
  Settings,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import { AppRoute, UserProfile } from "../types";
import { SafeImage } from "./SafeImage";

interface StudentSpaceLayoutProps {
  currentRoute: AppRoute;
  user: UserProfile;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const StudentSpaceLayout: React.FC<StudentSpaceLayoutProps> = ({
  currentRoute,
  user,
  onNavigate,
  onLogout,
  children,
}) => {
  const spaceNav: {
    label: string;
    route: AppRoute;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { label: "Profile", route: "profile", icon: User },
    { label: "My Projects", route: "my-projects", icon: FolderGit2 },
    { label: "Guidance Requests", route: "guidance-requests", icon: MessageSquareMore },
    { label: "Following", route: "following", icon: Users },
    { label: "Followers", route: "followers", icon: UserPlus },
  ];

  const accountNav: {
    label: string;
    route: AppRoute;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { label: "Edit Profile", route: "edit-profile", icon: Settings },
    { label: "Change Password", route: "change-password", icon: KeyRound },
  ];

  const allMobileNav = [...spaceNav, ...accountNav];

  return (
    <div className="min-h-[calc(100vh-70px)] bg-[#F3F7FC]">
      {/* Mobile / Tablet Horizontal Strip */}
      <div className="scrollbar-none overflow-x-auto border-b border-slate-200/80 bg-white px-4 py-2.5 lg:hidden">
        <div className="flex items-center gap-2">
          {allMobileNav.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[#0055F5] text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mx-auto flex max-w-[1380px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:gap-8 lg:px-8 lg:py-8">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-[94px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(11,16,38,0.03)]">
            {/* Student Summary */}
            <div className="flex items-center gap-3 border-b border-slate-100 p-5">
              <SafeImage
                src={user.avatarUrl}
                alt={user.name}
                className="h-11 w-11 shrink-0 rounded-xl object-cover ring-2 ring-[#EBF3FF]"
              />
              <div className="min-w-0">
                <p className="font-display truncate text-sm font-bold text-[#0B1026]">
                  {user.name}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {user.department} · {user.rollNo}
                </p>
              </div>
            </div>

            <div className="space-y-5 p-3">
              {/* Student Space Section */}
              <div>
                <p className="mb-2 px-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Student Space
                </p>
                <div className="space-y-1">
                  {spaceNav.map((item) => {
                    const Icon = item.icon;
                    const active = currentRoute === item.route;
                    return (
                      <button
                        key={item.route}
                        type="button"
                        onClick={() => onNavigate(item.route)}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all ${
                          active
                            ? "bg-[#EBF3FF] text-[#0055F5]"
                            : "text-slate-600 hover:bg-slate-50 hover:text-[#0B1026]"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${active ? "text-[#0055F5]" : "text-slate-400"}`}
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Account Section */}
              <div className="border-t border-slate-100 pt-2">
                <p className="mb-2 px-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Account
                </p>
                <div className="space-y-1">
                  {accountNav.map((item) => {
                    const Icon = item.icon;
                    const active = currentRoute === item.route;
                    return (
                      <button
                        key={item.route}
                        type="button"
                        onClick={() => onNavigate(item.route)}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all ${
                          active
                            ? "bg-[#EBF3FF] text-[#0055F5]"
                            : "text-slate-600 hover:bg-slate-50 hover:text-[#0B1026]"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${active ? "text-[#0055F5]" : "text-slate-400"}`}
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={onLogout}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
};
