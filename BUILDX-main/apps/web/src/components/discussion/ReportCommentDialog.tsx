import React, { useState } from "react";
import { Flag, X } from "lucide-react";
import { CommentReportReason } from "../../types";

const REPORT_REASONS: CommentReportReason[] = [
  "Abusive language",
  "Harassment",
  "Spam",
  "Inappropriate content",
  "Irrelevant content",
  "Other",
];

interface ReportCommentDialogProps {
  open: boolean;
  targetAuthorIdentity: string;
  onClose: () => void;
  onSubmit: (reason: CommentReportReason, details?: string) => void;
}

export const ReportCommentDialog: React.FC<ReportCommentDialogProps> = ({
  open,
  targetAuthorIdentity,
  onClose,
  onSubmit,
}) => {
  const [selectedReason, setSelectedReason] = useState<CommentReportReason>("Spam");
  const [details, setDetails] = useState("");

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(selectedReason, details.trim() || undefined);
    setDetails("");
    setSelectedReason("Spam");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-comment-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE8FF] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.22)]">
        <div className="flex items-center justify-between border-b border-[#EEF2F7] bg-[#F8FAFF] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
              <Flag className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="report-comment-title" className="text-sm font-bold text-[#0F172A]">
                Report Comment
              </h3>
              <p className="text-[11px] text-[#64748B]">Flagged for Build-X Administrator review</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-white hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-[#475569]">
            Why are you reporting the comment by{" "}
            <span className="font-semibold break-all text-[#0F172A]">{targetAuthorIdentity}</span>?
            Reported comments are queued for admin moderation without immediately removing the
            discussion.
          </p>

          <fieldset className="space-y-2">
            <legend className="mb-1 text-xs font-bold text-[#334155]">Select a reason</legend>
            {REPORT_REASONS.map((reason) => (
              <label
                key={reason}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                  selectedReason === reason
                    ? "border-[#0055F5] bg-[#EEF4FF] text-[#0F172A]"
                    : "border-[#E2E8F0] text-[#334155] hover:border-[#CBD5E1]"
                }`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={reason}
                  checked={selectedReason === reason}
                  onChange={() => setSelectedReason(reason)}
                  className="accent-[#0055F5]"
                />
                <span>{reason}</span>
              </label>
            ))}
          </fieldset>

          <div>
            <label
              htmlFor="report-extra-details"
              className="mb-1.5 block text-xs font-bold text-[#334155]"
            >
              Additional context (optional)
            </label>
            <textarea
              id="report-extra-details"
              rows={2}
              maxLength={300}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Add any helpful details for Build-X administrators..."
              className="w-full resize-none rounded-xl border border-[#DCE8FF] bg-[#F8FAFF] px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/25 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#E2E8F0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0055F5] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#0044CC]"
            >
              Submit Report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
