import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Project, ProjectComment, UserProfile } from "../../types";
import {
  formatStudentCommentIdentity,
  getProjectRoleBadge,
} from "../../services/discussionService";
import { CommentComposer } from "./CommentComposer";
import { CommentItem } from "./CommentItem";
import { CommentReply } from "./CommentReply";

interface CommentThreadProps {
  project: Project;
  parentComment: ProjectComment;
  replies: ProjectComment[];
  currentUser: UserProfile;
  highlightedCommentId?: string | null;
  onPostReply: (params: {
    parentCommentId: string;
    replyToCommentId: string;
    replyToIdentity: string;
    text: string;
  }) => { ok: boolean; error?: string } | void;
  onToggleLike: (commentId: string) => void;
  onEditSave: (commentId: string, newText: string) => { ok: boolean; error?: string } | void;
  onDeleteRequest: (comment: ProjectComment) => void;
  onReportRequest: (comment: ProjectComment, authorIdentity: string) => void;
}

export const CommentThread: React.FC<CommentThreadProps> = ({
  project,
  parentComment,
  replies,
  currentUser,
  highlightedCommentId = null,
  onPostReply,
  onToggleLike,
  onEditSave,
  onDeleteRequest,
  onReportRequest,
}) => {
  const [repliesExpanded, setRepliesExpanded] = useState(false);
  const [replyTarget, setReplyTarget] = useState<{
    replyToCommentId: string;
    replyToIdentity: string;
  } | null>(null);

  const visibleReplies = replies.filter((r) => !r.deleted);

  // Auto-expand thread if a deep-linked notification targets a reply inside it
  useEffect(() => {
    if (highlightedCommentId && visibleReplies.some((r) => r.id === highlightedCommentId)) {
      setRepliesExpanded(true);
    }
  }, [highlightedCommentId, visibleReplies]);

  const currentUserIdentity = formatStudentCommentIdentity(currentUser.name, currentUser.rollNo);
  const currentUserRoleBadge = getProjectRoleBadge(project, currentUser.name, currentUser.rollNo);

  const handleOpenReply = (replyToCommentId: string, replyToIdentity: string) => {
    setReplyTarget({ replyToCommentId, replyToIdentity });
  };

  const handleSubmitReply = (sanitizedText: string) => {
    if (!replyTarget) return { ok: false, error: "Reply target missing." };
    const res = onPostReply({
      parentCommentId: parentComment.id,
      replyToCommentId: replyTarget.replyToCommentId,
      replyToIdentity: replyTarget.replyToIdentity,
      text: sanitizedText,
    });
    if (res && res.ok === false) {
      return res;
    }
    setReplyTarget(null);
    setRepliesExpanded(true);
    return { ok: true };
  };

  return (
    <div className="space-y-2.5">
      {/* Main Parent Comment */}
      <CommentItem
        project={project}
        comment={parentComment}
        currentUser={currentUser}
        isHighlighted={highlightedCommentId === parentComment.id}
        onToggleLike={onToggleLike}
        onReplyClick={handleOpenReply}
        onEditSave={onEditSave}
        onDeleteRequest={onDeleteRequest}
        onReportRequest={onReportRequest}
      />

      {/* Single-level indented replies & inline reply composer */}
      {(visibleReplies.length > 0 || replyTarget) && (
        <div className="ml-4 space-y-2.5 border-l-2 border-[#DCE8FF] pl-3.5 sm:ml-7 sm:pl-5">
          {/* Inline Reply Composer */}
          {replyTarget && (
            <CommentComposer
              avatarUrl={currentUser.avatarUrl}
              studentIdentity={currentUserIdentity}
              roleBadge={currentUserRoleBadge}
              replyToIdentity={replyTarget.replyToIdentity}
              placeholder={`Reply to @${replyTarget.replyToIdentity}...`}
              submitLabel="Post Reply"
              autoFocus
              compact
              onCancel={() => setReplyTarget(null)}
              onSubmit={handleSubmitReply}
            />
          )}

          {/* Collapsible Replies Toggle */}
          {visibleReplies.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setRepliesExpanded((prev) => !prev)}
                aria-expanded={repliesExpanded}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold text-[#0055F5] transition-colors hover:bg-[#EEF4FF]"
              >
                {repliesExpanded ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Hide {visibleReplies.length === 1 ? "reply" : "replies"}
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    View {visibleReplies.length} {visibleReplies.length === 1 ? "reply" : "replies"}
                  </>
                )}
              </button>

              {repliesExpanded && (
                <div className="mt-2 space-y-2">
                  {visibleReplies.map((reply) => (
                    <CommentReply
                      key={reply.id}
                      project={project}
                      reply={reply}
                      currentUser={currentUser}
                      isHighlighted={highlightedCommentId === reply.id}
                      onToggleLike={onToggleLike}
                      onReplyClick={handleOpenReply}
                      onEditSave={onEditSave}
                      onDeleteRequest={onDeleteRequest}
                      onReportRequest={onReportRequest}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
