import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  MessageSquare,
  MessageSquareMore,
  Settings,
  ShieldCheck,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AppRoute, NotificationCategory, NotificationItem, UserProfile } from "../types";
import { BuildXLogo } from "./BuildXLogo";
import { SafeImage } from "./SafeImage";

interface DashboardHeaderProps {
  currentRoute: AppRoute;
  activeAnchor?: string | null;
  user: UserProfile;
  notifications: NotificationItem[];
  onNavigate: (
    route: AppRoute,
    options?: { projectId?: string; commentId?: string; scrollToSection?: string },
  ) => void;
  onMarkAllNotificationsRead: () => void;
  onMarkNotificationRead: (id: string) => void;
  onLogout: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  currentRoute,
  activeAnchor,
  user,
  notifications,
  onNavigate,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onLogout,
}) => {
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [flyoutTab, setFlyoutTab] = useState<"All" | NotificationCategory>("All");

  const bellRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const unreadCount = notifications.filter((n) => n.unread).length;

  // Authenticated student navigation — Explore is intentionally removed
  const topNavItems: { label: string; route: AppRoute; matchRoutes: AppRoute[] }[] = [
    { label: "Home", route: "dashboard", matchRoutes: ["dashboard"] },
    { label: "Projects", route: "projects", matchRoutes: ["projects", "project-details"] },
    { label: "Upload Project", route: "upload", matchRoutes: ["upload", "guidance-request"] },
    { label: "Your Projects", route: "my-projects", matchRoutes: ["my-projects"] },
    { label: "Contact", route: "contact", matchRoutes: ["contact"] },
  ];

  const filteredFlyout = notifications.filter((n) =>
    flyoutTab === "All" ? true : n.category === flyoutTab,
  );

  const getCategoryIcon = (cat: NotificationCategory) => {
    switch (cat) {
      case "Verification":
        return <ShieldCheck className="h-4 w-4 text-emerald-600" />;
      case "Guidance":
        return <MessageSquareMore className="h-4 w-4 text-[#0055F5]" />;
      case "Discussion":
        return <MessageSquare className="h-4 w-4 text-[#0055F5]" />;
      case "Social":
        return <UserPlus className="h-4 w-4 text-violet-600" />;
      default:
        return <Bell className="h-4 w-4 text-amber-600" />;
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 shadow-[0_1px_12px_rgba(11,16,38,0.03)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 md:h-[70px] lg:px-8">
        <BuildXLogo onClick={() => onNavigate("dashboard")} />

        {/* Desktop Nav */}
        <nav className="hidden h-full items-center gap-8 lg:flex" aria-label="Student Navigation">
          {topNavItems.map((item) => {
            const active =
              item.matchRoutes.includes(currentRoute) ||
              (item.route === "contact" &&
                currentRoute === "landing" &&
                activeAnchor === "contact");
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={`relative inline-flex h-full cursor-pointer items-center px-1 text-[14.5px] font-semibold whitespace-nowrap transition-colors ${
                  active ? "text-[#0055F5]" : "text-slate-600 hover:text-[#0B1026]"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-full bg-[#0055F5]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3.5">
          {/* Notification Bell + Flyout */}
          <div className="relative" ref={bellRef}>
            <button
              type="button"
              onClick={() => {
                setBellOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              className={`relative cursor-pointer rounded-xl border p-2.5 transition-all ${
                bellOpen || currentRoute === "notifications"
                  ? "border-[#DCE1FF] bg-[#EBF3FF] text-[#0055F5]"
                  : "border-slate-200/80 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#0055F5] px-1 text-[10px] font-bold text-white tabular-nums ring-2 ring-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {bellOpen && (
              <div className="absolute right-0 z-50 mt-2.5 w-[340px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 sm:w-[390px]">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#0B1026]">Notifications</h3>
                    <p className="text-xs text-slate-500">{unreadCount} unread campus alerts</p>
                  </div>
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#0055F5] hover:text-[#0043B3]"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                </div>

                {/* Quick Filter Tabs */}
                <div className="flex scrollbar-none items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-3 py-2">
                  {(["All", "Verification", "Guidance", "Discussion", "Social"] as const).map(
                    (tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setFlyoutTab(tab)}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                          flyoutTab === tab
                            ? "bg-[#0055F5] text-white"
                            : "text-slate-600 hover:bg-slate-200/70"
                        }`}
                      >
                        {tab}
                      </button>
                    ),
                  )}
                </div>

                <div className="max-h-[340px] divide-y divide-slate-100 overflow-y-auto">
                  {filteredFlyout.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onMarkNotificationRead(item.id);
                        setBellOpen(false);
                        if (item.targetRoute) {
                          onNavigate(item.targetRoute, {
                            projectId: item.targetProjectId,
                            commentId: item.targetCommentId,
                          });
                        }
                      }}
                      className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                        item.unread ? "bg-[#F5F9FF]" : "bg-white"
                      }`}
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white">
                        {getCategoryIcon(item.category)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs leading-snug font-semibold text-[#0B1026]">
                            {item.title}
                          </p>
                          {item.unread && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#0055F5]" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                          {item.description}
                        </p>
                        <span className="mt-1 inline-block text-[11px] font-medium text-slate-400">
                          {item.timeAgo}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="border-t border-slate-100 bg-slate-50 p-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBellOpen(false);
                      onNavigate("notifications");
                    }}
                    className="w-full cursor-pointer rounded-xl py-2 text-xs font-bold text-[#0055F5] transition-colors hover:bg-[#EBF3FF]"
                  >
                    Open Full Notifications Hub
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Profile Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setBellOpen(false);
              }}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white py-1 pr-3 pl-1.5 transition-colors hover:bg-slate-50"
            >
              <SafeImage
                src={user.avatarUrl}
                alt={user.name}
                className="h-8 w-8 shrink-0 rounded-lg object-cover"
              />
              <div className="hidden text-left sm:block">
                <p className="text-xs leading-tight font-bold whitespace-nowrap text-[#0B1026]">
                  {user.name}
                </p>
                <p className="text-[11px] leading-tight font-medium whitespace-nowrap text-slate-500">
                  {user.department} · Verified
                </p>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 z-50 mt-2.5 w-64 rounded-2xl border border-slate-200 bg-white py-2 shadow-2xl shadow-slate-900/10">
                <div className="border-b border-slate-100 px-4 py-2.5">
                  <p className="text-sm font-bold text-[#0B1026]">{user.name}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                </div>

                <div className="py-1.5">
                  {[
                    { label: "My Profile & Portfolio", route: "profile" as AppRoute, icon: User },
                    {
                      label: "My Guidance Requests",
                      route: "guidance-requests" as AppRoute,
                      icon: MessageSquareMore,
                    },
                    {
                      label: `Following (${user.followingCount})`,
                      route: "following" as AppRoute,
                      icon: Users,
                    },
                    {
                      label: `Followers (${user.followersCount})`,
                      route: "followers" as AppRoute,
                      icon: UserPlus,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.route}
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onNavigate(item.route);
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-[#F0F6FF] hover:text-[#0055F5]"
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-slate-100 py-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate("edit-profile");
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-[#F0F6FF] hover:text-[#0055F5]"
                  >
                    <Settings className="h-4 w-4 shrink-0" />
                    <span>Edit Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate("change-password");
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-[#F0F6FF] hover:text-[#0055F5]"
                  >
                    <KeyRound className="h-4 w-4 shrink-0" />
                    <span>Change Password</span>
                  </button>
                </div>

                <div className="border-t border-slate-100 pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="cursor-pointer rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="space-y-1 border-t border-slate-100 bg-white px-4 py-3 shadow-lg lg:hidden">
          {topNavItems.map((item) => {
            const active =
              item.matchRoutes.includes(currentRoute) ||
              (item.route === "contact" &&
                currentRoute === "landing" &&
                activeAnchor === "contact");
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigate(item.route);
                }}
                className={`block w-full rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold ${
                  active ? "bg-[#EBF3FF] text-[#0055F5]" : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
