import React, { useMemo, useState } from "react";
import { Award, Search, Sparkles, UserCheck, UserPlus, Users } from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { AppRoute, PeerConnection } from "../types";

interface ConnectionsPageProps {
  mode: "following" | "followers";
  peers: PeerConnection[];
  onSwitchMode: (mode: "following" | "followers") => void;
  onToggleFollowPeer: (peerId: string) => void;
  onNavigate: (route: AppRoute) => void;
}

export const ConnectionsPage: React.FC<ConnectionsPageProps> = ({
  mode,
  peers,
  onSwitchMode,
  onToggleFollowPeer,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState("");

  const followingCount = peers.filter((p) => p.isFollowing).length;
  const followersCount = peers.filter((p) => p.followsYou).length;

  const list = useMemo(() => {
    return peers
      .filter((p) => (mode === "following" ? p.isFollowing : p.followsYou))
      .filter((p) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.username.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q) ||
          p.topSkill.toLowerCase().includes(q)
        );
      });
  }, [peers, mode, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#0B162C] p-6 text-white shadow-md sm:p-8">
        <div className="pointer-events-none absolute inset-0 opacity-25">
          <SafeImage
            src={DESIGN_IMAGES.connectionsBanner}
            alt="Campus Connections Banner"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
              Campus Innovator Network
            </h1>
            <p className="mt-1 text-xs text-blue-100 sm:text-sm">
              Connect with cross-department builders, teammates, and domain specialists.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("projects")}
            className="inline-flex cursor-pointer items-center gap-2 self-start rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-[#0055F5] shadow-md hover:bg-blue-50 sm:self-center"
          >
            <Sparkles className="h-4 w-4" />
            <span>Browse Campus Projects</span>
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center">
        <div className="inline-flex items-center rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => onSwitchMode("following")}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-bold tabular-nums ${
              mode === "following" ? "bg-white text-[#0055F5] shadow-xs" : "text-slate-600"
            }`}
          >
            Following ({followingCount})
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode("followers")}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-bold tabular-nums ${
              mode === "followers" ? "bg-white text-[#0055F5] shadow-xs" : "text-slate-600"
            }`}
          >
            Followers ({followersCount})
          </button>
        </div>

        <div className="relative sm:w-72">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, @handle, or skill..."
            className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs focus:border-[#0055F5] focus:outline-none"
          />
        </div>
      </div>

      {/* Peer Rows */}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        {list.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No campus peers match your search.
          </div>
        ) : (
          list.map((peer) => (
            <div
              key={peer.id}
              className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-[#F8FBFF] sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                <div className="relative shrink-0">
                  <SafeImage
                    src={peer.avatarUrl}
                    alt={peer.name}
                    className="h-12 w-12 rounded-2xl object-cover"
                  />
                  {peer.online && (
                    <span className="absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-[#0B1026]">{peer.name}</h3>
                    <span className="text-xs text-slate-400">{peer.username}</span>
                    <span className="rounded-md bg-[#EBF3FF] px-2 py-0.5 text-[10px] font-bold text-[#0055F5]">
                      {peer.department} · {peer.year}
                    </span>
                    {peer.followsYou && mode === "following" && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        Follows you
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">{peer.bio}</p>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 tabular-nums">
                    <span className="font-semibold text-[#0055F5]">{peer.topSkill}</span>
                    <span>· {peer.projectsCount} Verified Projects</span>
                    <span>· {peer.followersCount} Followers</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleFollowPeer(peer.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:self-center ${
                  peer.isFollowing
                    ? "bg-[#EBF3FF] text-[#0055F5] hover:bg-rose-50 hover:text-rose-600"
                    : "bg-[#0055F5] text-white hover:bg-[#0043B3]"
                }`}
              >
                {peer.isFollowing ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Following</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Follow Back</span>
                  </>
                )}
              </button>
            </div>
          ))
        )}
      </div>

      {/* 3 Bento Insight Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            title: "Cross-Dept Reach",
            desc: "You connect with builders across CSM, CSE, ECE, CSC, EEE, MECH & CIVIL.",
            icon: Users,
          },
          {
            title: "Co-Author Teams",
            desc: "4 peers in your network collaborated on verified capstone prototypes.",
            icon: Award,
          },
          {
            title: "Live Lab Activity",
            desc: `${peers.filter((p) => p.online).length} peers in your circle are active on Build-X today.`,
            icon: Sparkles,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="space-y-1.5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0055F5]">
                <Icon className="h-4 w-4" />
                <span>{card.title}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{card.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
