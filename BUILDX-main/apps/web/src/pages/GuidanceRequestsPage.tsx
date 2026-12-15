import React, { useMemo, useState } from "react";
import { CheckCircle2, Clock, FileText, MessageSquareMore, Plus, Send, X } from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { AppRoute, GuidanceRequest, GuidanceStatus } from "../types";

interface GuidanceRequestsPageProps {
  requests: GuidanceRequest[];
  onNavigate: (route: AppRoute) => void;
  onResolveRequest: (id: string, note?: string) => void;
}

export const GuidanceRequestsPage: React.FC<GuidanceRequestsPageProps> = ({
  requests,
  onNavigate,
  onResolveRequest,
}) => {
  const [statusFilter, setStatusFilter] = useState<"All" | GuidanceStatus>("All");
  const [activeTicket, setActiveTicket] = useState<GuidanceRequest | null>(null);
  const [followUpNote, setFollowUpNote] = useState("");

  const filtered = useMemo(
    () => requests.filter((r) => (statusFilter === "All" ? true : r.status === statusFilter)),
    [requests, statusFilter],
  );

  const getBadgeStyle = (status: GuidanceStatus) => {
    switch (status) {
      case "Replied":
        return "bg-blue-50 text-[#0055F5] border-blue-200";
      case "Resolved":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "In Progress":
        return "bg-violet-50 text-violet-700 border-violet-200";
      default:
        return "bg-amber-50 text-amber-700 border-amber-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#0B162C] p-6 text-white shadow-md sm:p-8">
        <div className="pointer-events-none absolute inset-0 opacity-25">
          <SafeImage
            src={DESIGN_IMAGES.guidanceBanner}
            alt="Guidance Requests Banner"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
              My Guidance Requests
            </h1>
            <p className="mt-1 text-xs text-blue-100 sm:text-sm">
              Track administrator feedback, architecture reviews, and lab troubleshooting tickets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("guidance-request")}
            className="inline-flex cursor-pointer items-center gap-2 self-start rounded-xl bg-[#0055F5] px-5 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#0043B3] sm:self-center"
          >
            <Plus className="h-4 w-4" />
            <span>New Guidance Request</span>
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex scrollbar-none items-center gap-2 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-3.5">
        {(["All", "Pending Review", "Replied", "In Progress", "Resolved"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
              statusFilter === st
                ? "bg-[#0055F5] text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Ticket List */}
      <div className="space-y-3.5">
        {filtered.map((req) => (
          <div
            key={req.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-[#0055F5]/40 md:flex-row md:items-center"
          >
            <div className="flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-[#0055F5] tabular-nums">
                  {req.ticketCode}
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  {req.department} · {req.category}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getBadgeStyle(
                    req.status,
                  )}`}
                >
                  {req.status}
                </span>
              </div>

              <h3 className="font-display text-base font-bold text-[#0B1026]">
                {req.projectTitle}
              </h3>

              <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                {req.issueDescription}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                <span>Submitted {req.submittedAt}</span>
                {req.adminReviewer && <span>· Reviewer: {req.adminReviewer}</span>}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTicket(req);
                  setFollowUpNote("");
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#EBF3FF] px-4 py-2.5 text-xs font-bold text-[#0055F5] hover:bg-[#DCE8FF]"
              >
                <MessageSquareMore className="h-4 w-4" />
                <span>View Details</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Ticket Detail Modal */}
      {activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#0055F5]">
                    {activeTicket.ticketCode}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getBadgeStyle(
                      activeTicket.status,
                    )}`}
                  >
                    {activeTicket.status}
                  </span>
                </div>
                <h2 className="font-display mt-1 text-xl font-extrabold text-[#0B1026]">
                  {activeTicket.projectTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="cursor-pointer rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 rounded-2xl border border-slate-200/70 bg-[#F8FBFF] p-4">
              <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Issue Description
              </p>
              <p className="text-sm leading-relaxed text-slate-700">
                {activeTicket.issueDescription}
              </p>
              {activeTicket.attachmentName && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#0055F5]">
                  <FileText className="h-3.5 w-3.5" />
                  <span>{activeTicket.attachmentName}</span>
                </div>
              )}
            </div>

            {activeTicket.adminReply ? (
              <div className="space-y-2 rounded-2xl border border-[#DCE1FF] bg-[#EBF3FF] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#0055F5]">
                  <span>{activeTicket.adminReviewer ?? "Build-X Admin Reply"}</span>
                  <span className="text-[11px] text-slate-500">{activeTicket.adminReplyAt}</span>
                </div>
                <p className="text-sm leading-relaxed text-[#0B1026]">{activeTicket.adminReply}</p>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  Assigned to Build-X {activeTicket.department} Admin Review Team. Average response
                  time is under 24 hours.
                </span>
              </div>
            )}

            {activeTicket.status !== "Resolved" && (
              <div className="space-y-3 border-t border-slate-100 pt-2">
                <label className="block text-xs font-bold text-slate-700">
                  Add Follow-Up Note or Mark Resolved
                </label>
                <textarea
                  rows={2}
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  placeholder="Share test results or add an update for the Build-X admin team..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                />
                <div className="flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResolveRequest(activeTicket.id, followUpNote);
                      setActiveTicket(null);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Mark Ticket Resolved</span>
                  </button>
                  {followUpNote.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        onResolveRequest(activeTicket.id, followUpNote);
                        setActiveTicket(null);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0055F5] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0043B3]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send Note</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
