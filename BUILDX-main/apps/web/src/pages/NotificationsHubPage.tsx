import React, { useMemo, useState } from "react";
import {
  Bell,
  CheckCheck,
  MessageSquare,
  MessageSquareMore,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { AppRoute, NotificationCategory, NotificationItem, UserProfile } from "../types";

interface NotificationsHubPageProps {
  user: UserProfile;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onToggleRead: (id: string) => void;
  onNavigate: (route: AppRoute, options?: { projectId?: string; commentId?: string }) => void;
  onToast: (title: string, description?: string) => void;
}

export const NotificationsHubPage: React.FC<NotificationsHubPageProps> = ({
  user,
  notifications,
  onMarkAllRead,
  onToggleRead,
  onNavigate,
  onToast,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<"All" | NotificationCategory>("All");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [prefs, setPrefs] = useState({
    verification: true,
    guidance: true,
    discussion: true,
    social: true,
    expo: true,
  });

  const filtered = useMemo(() => {
    return notifications
      .filter((n) => (selectedCategory === "All" ? true : n.category === selectedCategory))
      .filter((n) => (unreadOnly ? n.unread : true))
      .filter((n) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return n.title.toLowerCase().includes(q) || n.description.toLowerCase().includes(q);
      });
  }, [notifications, selectedCategory, unreadOnly, searchQuery]);

  const groups: ("Today" | "Yesterday" | "Earlier")[] = ["Today", "Yesterday", "Earlier"];
  const unreadCount = notifications.filter((n) => n.unread).length;

  const getIcon = (cat: NotificationCategory) => {
    switch (cat) {
      case "Verification":
        return <ShieldCheck className="h-5 w-5 text-emerald-600" />;
      case "Guidance":
        return <MessageSquareMore className="h-5 w-5 text-[#0055F5]" />;
      case "Discussion":
        return <MessageSquare className="h-5 w-5 text-[#0055F5]" />;
      case "Social":
        return <UserPlus className="h-5 w-5 text-violet-600" />;
      default:
        return <Bell className="h-5 w-5 text-amber-600" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F7FC] pb-16">
      <div className="mx-auto max-w-[1380px] space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Header Bar */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-400">
              <button
                type="button"
                onClick={() => onNavigate("dashboard")}
                className="cursor-pointer hover:text-[#0055F5]"
              >
                Dashboard
              </button>
              <span>/</span>
              <span className="text-[#0B1026]">Notifications</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#0B1026] sm:text-3xl">
              Notifications Hub
            </h1>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {unreadCount} unread campus alerts across verifications, guidance, and peers
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setUnreadOnly((u) => !u)}
              className={`cursor-pointer rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                unreadOnly
                  ? "border-[#DCE1FF] bg-[#EBF3FF] text-[#0055F5]"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              Unread Only
            </button>
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0055F5] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#0043B3]"
            >
              <CheckCheck className="h-4 w-4" />
              <span>Mark All as Read</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Feed */}
          <div className="space-y-5 lg:col-span-8">
            {/* Tabs + Search */}
            <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center">
              <div className="flex scrollbar-none items-center gap-1.5 overflow-x-auto">
                {(
                  ["All", "Verification", "Guidance", "Discussion", "Social", "System"] as const
                ).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSelectedCategory(tab)}
                    className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                      selectedCategory === tab
                        ? "bg-[#0055F5] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="relative sm:w-56">
                <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter alerts..."
                  className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs focus:border-[#0055F5] focus:outline-none"
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="space-y-2 rounded-3xl border border-slate-200 bg-white p-12 text-center">
                <p className="font-display text-base font-bold text-[#0B1026]">
                  You are all caught up!
                </p>
                <p className="text-xs text-slate-500">
                  No alerts match the current filter criteria.
                </p>
              </div>
            ) : (
              groups.map((grp) => {
                const items = filtered.filter((n) => n.group === grp);
                if (items.length === 0) return null;
                return (
                  <div key={grp} className="space-y-3">
                    <h2 className="px-1 text-xs font-bold tracking-wider text-slate-400 uppercase">
                      {grp}
                    </h2>
                    <div className="space-y-3">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 transition-all sm:flex-row sm:items-center ${
                            item.unread
                              ? "border-[#DCE1FF] bg-[#F5F9FF] shadow-xs"
                              : "border-slate-200/80 bg-white"
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white">
                              {getIcon(item.category)}
                            </div>
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600">
                                  {item.category}
                                </span>
                                <span className="text-[11px] text-slate-400">{item.timeAgo}</span>
                                {item.unread && (
                                  <span className="h-2 w-2 rounded-full bg-[#0055F5]" />
                                )}
                              </div>
                              <h3 className="font-display text-sm font-bold text-[#0B1026]">
                                {item.title}
                              </h3>
                              <p className="text-xs leading-relaxed text-slate-600">
                                {item.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                            {item.actionLabel && item.targetRoute && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (item.unread) onToggleRead(item.id);
                                  onNavigate(item.targetRoute!, {
                                    projectId: item.targetProjectId,
                                    commentId: item.targetCommentId,
                                  });
                                }}
                                className="cursor-pointer rounded-xl bg-[#0055F5] px-3.5 py-2 text-xs font-bold whitespace-nowrap text-white hover:bg-[#0043B3]"
                              >
                                {item.actionLabel}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onToggleRead(item.id)}
                              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold whitespace-nowrap text-slate-600 hover:bg-slate-50"
                            >
                              {item.unread ? "Mark Read" : "Unread"}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Pulse & Preferences */}
          <aside className="space-y-5 lg:col-span-4">
            {/* Verification Readiness Gauge */}
            <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                    Monthly Pulse
                  </p>
                  <h3 className="font-display text-lg font-extrabold text-[#0B1026]">
                    Verification Readiness
                  </h3>
                </div>
                <span className="font-display text-2xl font-extrabold text-[#0055F5] tabular-nums">
                  {user.verificationScore}%
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0055F5] to-emerald-500"
                  style={{ width: `${user.verificationScore}%` }}
                />
              </div>
              <p className="text-xs leading-relaxed text-slate-500">
                Your verified projects and active guidance threads keep you in the top 10% of{" "}
                {user.department} creators this semester.
              </p>
            </div>

            {/* Notification Preferences */}
            <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#0B1026]">
                Notification Preferences
              </h3>
              <div className="space-y-3">
                {[
                  { key: "verification" as const, label: "Admin Verification Updates" },
                  { key: "guidance" as const, label: "Admin Guidance Replies" },
                  { key: "discussion" as const, label: "Project Discussion Replies & Likes" },
                  { key: "social" as const, label: "Peer Followers & Bookmarks" },
                  { key: "expo" as const, label: "Campus Hackathon & Expo Alerts" },
                ].map((pref) => (
                  <label
                    key={pref.key}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-100 bg-[#F8FBFF] p-3"
                  >
                    <span className="text-xs font-semibold text-slate-700">{pref.label}</span>
                    <input
                      type="checkbox"
                      checked={prefs[pref.key]}
                      onChange={(e) => {
                        setPrefs((p) => ({ ...p, [pref.key]: e.target.checked }));
                        onToast("Preferences Updated", `${pref.label} preference saved.`);
                      }}
                      className="h-4 w-4 accent-[#0055F5]"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Expo Banner */}
            <div className="space-y-3 rounded-3xl bg-gradient-to-br from-[#0041BF] to-[#0055F5] p-6 text-white shadow-lg shadow-blue-600/20">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-100">
                <Sparkles className="h-4 w-4" />
                <span>Upcoming Campus Event</span>
              </div>
              <h3 className="font-display text-lg font-extrabold">
                Build-X Annual Innovation Expo 2025
              </h3>
              <p className="text-xs leading-relaxed text-blue-100">
                Verified projects submitted before April 10 qualify automatically for live hardware
                &amp; AI showcase booths.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("upload")}
                className="w-full cursor-pointer rounded-xl bg-white py-2.5 text-xs font-bold text-[#0055F5] hover:bg-blue-50"
              >
                Submit Project for Expo
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
