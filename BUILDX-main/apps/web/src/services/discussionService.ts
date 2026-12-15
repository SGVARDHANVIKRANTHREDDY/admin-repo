import { CommentReportReason, Project, ProjectComment, UserProfile } from "../types";

export const MAX_COMMENT_LENGTH = 1000;

/**
 * Generates the mandatory student comment identity format:
 *   Student_name_x_roll_number
 *
 *   Name: "P Harsha", Roll No: "23XX1A0401"  -> "P_Harsha_x_23XX1A0401"
 */
export function formatStudentCommentIdentity(fullName: string, rollNo: string): string {
  const cleanedName = fullName
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join("_");

  const cleanedRoll = rollNo.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return `${cleanedName || "Student"}_x_${cleanedRoll || "ROLLNO"}`;
}

/**
 * Determines whether a comment author is the Project Creator or a Project Team member
 * based strictly on authoritative project metadata.
 */
export function getProjectRoleBadge(
  project: Project,
  authorName: string,
  authorRollNo: string,
): "Project Creator" | "Project Team" | null {
  const normalizedRoll = authorRollNo.trim().toUpperCase();
  const normalizedName = authorName.trim().toLowerCase();

  const teamMembers = project.teamMembers ?? [];
  const leadMember = teamMembers.find((m) => m.isLead);
  const isCreatorByRoll = leadMember && leadMember.rollNo.trim().toUpperCase() === normalizedRoll;
  const isCreatorByName = project.uploadedBy?.trim().toLowerCase() === normalizedName;

  if (isCreatorByRoll || isCreatorByName) {
    return "Project Creator";
  }

  const isTeamMember = teamMembers.some(
    (m) =>
      m.rollNo.trim().toUpperCase() === normalizedRoll ||
      m.name.trim().toLowerCase() === normalizedName,
  );

  return isTeamMember ? "Project Team" : null;
}

/**
 * Strict text-only validation for Build-X Project Discussions.
 * Rejects empty/whitespace text, >1000 characters, HTML/script tags,
 * data URIs, GIF/sticker links, and embedded image/video/audio URLs.
 * Allows plain text and standard Unicode emojis.
 */
export function validatePlainTextComment(rawText: string): {
  valid: boolean;
  error?: string;
  sanitized: string;
} {
  const normalized = rawText.replace(/\r\n/g, "\n");
  const trimmed = normalized.trim();

  if (!trimmed) {
    return {
      valid: false,
      error: "Please enter a text comment before posting.",
      sanitized: "",
    };
  }

  if (trimmed.length > MAX_COMMENT_LENGTH) {
    return {
      valid: false,
      error: `Comments cannot exceed ${MAX_COMMENT_LENGTH} characters.`,
      sanitized: trimmed,
    };
  }

  // Reject HTML markup, scripts, or event handlers
  if (
    /<\s*\/?\s*[a-z][^>]*>/i.test(trimmed) ||
    /javascript\s*:/i.test(trimmed) ||
    /on\w+\s*=/i.test(trimmed)
  ) {
    return {
      valid: false,
      error: "HTML tags and scripts are not allowed. Please post plain text only.",
      sanitized: trimmed,
    };
  }

  // Reject base64 data URIs or pasted media embeds
  if (/data:(image|video|audio|application)\//i.test(trimmed)) {
    return {
      valid: false,
      error: "Images, GIFs, stickers, and media attachments are not supported.",
      sanitized: trimmed,
    };
  }

  // Reject direct GIF, sticker, image, video, or audio file links
  const mediaPattern =
    /(https?:\/\/[^\s]+\.(gif|webp|png|jpe?g|svg|bmp|mp4|webm|mov|avi|mp3|wav|ogg)(\?[^\s]*)?)|(https?:\/\/(www\.)?(giphy\.com|media\.giphy\.com|tenor\.com|media\.tenor\.com|imgur\.com|stickers\.)[^\s]*)/i;
  if (mediaPattern.test(trimmed)) {
    return {
      valid: false,
      error:
        "GIFs, stickers, and embedded media links are not permitted in Build-X discussions. Use plain text only.",
      sanitized: trimmed,
    };
  }

  return {
    valid: true,
    sanitized: trimmed,
  };
}

export function formatRelativeTimestamp(isoString: string): string {
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) return "Recently";
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));

  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} ${diffMin === 1 ? "min" : "mins"} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ${diffHr === 1 ? "hour" : "hours"} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay} days ago`;

  return new Date(isoString).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });
}

export function buildNewCommentRecord(params: {
  projectId: string;
  user: UserProfile;
  text: string;
  parentCommentId?: string | null;
  replyToCommentId?: string | null;
  replyToIdentity?: string | null;
}): ProjectComment {
  return {
    id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    projectId: params.projectId,
    authorStudentId: params.user.id,
    authorName: params.user.name,
    authorRollNo: params.user.rollNo,
    authorAvatar: params.user.avatarUrl,
    parentCommentId: params.parentCommentId ?? null,
    replyToCommentId: params.replyToCommentId ?? null,
    replyToIdentity: params.replyToIdentity ?? null,
    text: params.text,
    createdAt: new Date().toISOString(),
    edited: false,
    deleted: false,
    moderationStatus: "active",
    likedByStudentIds: [],
    reports: [],
  };
}

export function applyToggleLike(
  comments: ProjectComment[],
  commentId: string,
  studentId: string,
): { updated: ProjectComment[]; liked: boolean; target?: ProjectComment } {
  let liked = false;
  let target: ProjectComment | undefined;

  const updated = comments.map((c) => {
    if (c.id !== commentId) return c;
    target = c;
    const alreadyLiked = c.likedByStudentIds.includes(studentId);
    liked = !alreadyLiked;
    const nextLikes = alreadyLiked
      ? c.likedByStudentIds.filter((id) => id !== studentId)
      : [...c.likedByStudentIds, studentId];
    return { ...c, likedByStudentIds: nextLikes };
  });

  return { updated, liked, target };
}

export function applyEditComment(
  comments: ProjectComment[],
  commentId: string,
  studentId: string,
  newText: string,
): ProjectComment[] {
  return comments.map((c) => {
    if (c.id !== commentId) return c;
    // Enforce ownership
    if (c.authorStudentId !== studentId) return c;
    return {
      ...c,
      text: newText,
      edited: true,
      updatedAt: new Date().toISOString(),
    };
  });
}

export function applyDeleteComment(
  comments: ProjectComment[],
  commentId: string,
  studentId: string,
): ProjectComment[] {
  const target = comments.find((c) => c.id === commentId);
  if (!target || target.authorStudentId !== studentId) return comments;

  // If parent comment has active replies, preserve conversation with neutral placeholder
  const hasReplies =
    target.parentCommentId === null &&
    comments.some((c) => c.parentCommentId === commentId && !c.deleted);

  if (hasReplies) {
    return comments.map((c) =>
      c.id === commentId
        ? {
            ...c,
            deleted: true,
            text: "",
            updatedAt: new Date().toISOString(),
          }
        : c,
    );
  }

  return comments.filter((c) => c.id !== commentId);
}

export function applyReportComment(
  comments: ProjectComment[],
  commentId: string,
  reporterStudentId: string,
  reason: CommentReportReason,
  details?: string,
): ProjectComment[] {
  return comments.map((c) => {
    if (c.id !== commentId) return c;
    const alreadyReported = c.reports.some((r) => r.reporterStudentId === reporterStudentId);
    if (alreadyReported) return c;

    return {
      ...c,
      moderationStatus: "reported",
      reports: [
        ...c.reports,
        {
          reporterStudentId,
          reason,
          details: details?.trim() || undefined,
          reportedAt: new Date().toISOString(),
        },
      ],
    };
  });
}

export function countVisibleDiscussionItems(comments: ProjectComment[], projectId: string): number {
  return comments.filter((c) => c.projectId === projectId && !c.deleted).length;
}
