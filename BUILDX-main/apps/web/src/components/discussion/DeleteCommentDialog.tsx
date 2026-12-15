import React from "react";
import { Trash2, X } from "lucide-react";

interface DeleteCommentDialogProps {
  open: boolean;
  hasReplies: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteCommentDialog: React.FC<DeleteCommentDialogProps> = ({
  open,
  hasReplies,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-comment-title"
    >
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.22)]">
        <div className="flex items-center justify-between border-b border-[#EEF2F7] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 id="delete-comment-title" className="text-sm font-bold text-[#0F172A]">
              Delete Comment?
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-[#475569] sm:text-[13px]">
            {hasReplies
              ? 'This comment has student replies. Deleting it will replace your message with a neutral "Comment deleted" notice while keeping the replies intact.'
              : "Are you sure you want to permanently delete your comment? This action cannot be undone."}
          </p>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#E2E8F0]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-rose-700"
            >
              Delete Comment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
