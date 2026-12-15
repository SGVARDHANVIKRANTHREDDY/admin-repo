import React, { useState } from "react";
import { AlertCircle, Check, CornerDownRight, Flag, X } from "lucide-react";
import { Project, ProjectComment, UserProfile } from "../../types";
import {
  MAX_COMMENT_LENGTH,
  formatRelativeTimestamp,
  formatStudentCommentIdentity,
  getProjectRoleBadge,
  validatePlainTextComment,
} from "../../services/discussionService";
import { CommentLikeButton } from "./CommentLikeButton";
import { CommentOptionsMenu } from "./CommentOptionsMenu";

interface CommentItemProps {
  project: Project;
  comment: ProjectComment;
  currentUser: UserProfile;
  isHighlighted?: boolean;
  onToggleLike: (commentId: string) => void;
  onReplyClick: (replyToCommentId: string, replyToIdentity: string) => void;
  onEditSave: (commentId: string, newText: string) => { ok: boolean; error?: string } | void;
  onDeleteRequest: (comment: ProjectComment) => void;
  onReportRequest: (comment: ProjectComment, authorIdentity: string) => void;
}

export const CommentItem: React.FC<CommentItemProps> = ({
  project,
  comment,
  currentUser,
  isHighlighted = false,
  onToggleLike,
  onReplyClick,
  onEditSave,
  onDeleteRequest,
  onReportRequest,
}) => {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(comment.text);
  const [editError, setEditError] = useState<string | null>(null);

  // Neutral placeholder when a parent comment with active replies was deleted
  if (comment.deleted) {
    return (
      <div
        id={`comment-${comment.id}`}
        className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-xs text-[#64748B] italic sm:text-[13px]"
      >
        Comment deleted
      </div>
    );
  }

  const authorIdentity = formatStudentCommentIdentity(comment.authorName, comment.authorRollNo);
  const roleBadge = getProjectRoleBadge(project, comment.authorName, comment.authorRollNo);
  const isOwner = comment.authorStudentId === currentUser.id;
  const liked = comment.likedByStudentIds.includes(currentUser.id);
  const alreadyReported = comment.reports.some((r) => r.reporterStudentId === currentUser.id);

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePlainTextComment(editText);
    if (!validation.valid) {
      setEditError(validation.error || "Unable to save changes.");
      return;
    }
    const result = onEditSave(comment.id, validation.sanitized);
    if (result && result.ok === false) {
      setEditError(result.error || "Could not update comment.");
      return;
    }
    setEditing(false);
    setEditError(null);
  };

  return (
    <div
      id={`comment-${comment.id}`}
      className={`rounded-2xl px-4 py-3.5 transition-all duration-500 ${
        isHighlighted
          ? "bg-[#EEF5FF] ring-2 ring-[#0055F5]/40"
          : "border border-[#E6EFFC] bg-white hover:border-[#CFE0FF]"
      }`}
    >
      <div className="flex items-start gap-3">
        {comment.authorAvatar ? (
          <img
            src={comment.authorAvatar}
            alt={authorIdentity}
            className="mt-0.5 h-9 w-9 shrink-0 rounded-full border border-[#CFE0FF] object-cover sm:h-10 sm:w-10"
          />
        ) : (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DCE8FF] text-sm font-bold text-[#0055F5] sm:h-10 sm:w-10">
            {comment.authorName.charAt(0).toUpperCase()}
          </div>
        )}

        <div className="min-w-0 flex-1">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[13px] font-bold break-all text-[#0F172A] sm:text-sm">
                {authorIdentity}
              </span>
              {roleBadge && (
                <span className="inline-flex items-center rounded-md border border-[#CFE0FF] bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-bold text-[#0055F5]">
                  {roleBadge}
                </span>
              )}
              <span className="text-xs font-medium text-[#64748B]">
                {formatRelativeTimestamp(comment.createdAt)}
              </span>
              {comment.edited && (
                <span className="text-xs font-medium text-[#94A3B8]">(Edited)</span>
              )}
              {alreadyReported && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700">
                  <Flag className="h-3 w-3" aria-hidden="true" />
                  Reported
                </span>
              )}
            </div>

            {!editing && (
              <CommentOptionsMenu
                isOwner={isOwner}
                alreadyReported={alreadyReported}
                onEdit={() => {
                  setEditText(comment.text);
                  setEditError(null);
                  setEditing(true);
                }}
                onDelete={() => onDeleteRequest(comment)}
                onReport={() => onReportRequest(comment, authorIdentity)}
              />
            )}
          </div>

          {/* Comment Text or Inline Edit Form */}
          {editing ? (
            <form onSubmit={handleSaveEdit} className="mt-2.5 space-y-2">
              <textarea
                rows={3}
                value={editText}
                onChange={(e) => {
                  setEditText(e.target.value);
                  if (editError) setEditError(null);
                }}
                onPaste={(e) => {
                  const hasMedia =
                    (e.clipboardData?.files && e.clipboardData.files.length > 0) ||
                    Array.from(e.clipboardData?.items || []).some(
                      (i) => i.kind === "file" || i.type.startsWith("image/"),
                    );
                  if (hasMedia) {
                    e.preventDefault();
                    setEditError(
                      "Media attachments and images are not permitted. Use plain text only.",
                    );
                  }
                }}
                className="w-full resize-y rounded-xl border border-[#0055F5] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#0F172A] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
              />
              {editError && (
                <p className="flex items-center gap-1.5 text-xs text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {editError}
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                  {editText.length} / {MAX_COMMENT_LENGTH} characters
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setEditError(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#F1F5F9]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!editText.trim() || editText.length > MAX_COMMENT_LENGTH}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0055F5] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#0044CC] disabled:bg-[#94A3B8]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-[#1E293B]">
              {comment.text}
            </p>
          )}

          {/* Action Row */}
          {!editing && (
            <div className="mt-2.5 flex items-center gap-2">
              <CommentLikeButton
                liked={liked}
                count={comment.likedByStudentIds.length}
                onToggle={() => onToggleLike(comment.id)}
              />
              <button
                type="button"
                onClick={() => onReplyClick(comment.id, authorIdentity)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#64748B] transition-colors hover:bg-[#EEF4FF] hover:text-[#0055F5]"
              >
                <CornerDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                Reply
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
