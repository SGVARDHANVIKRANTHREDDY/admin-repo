import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Info, Send } from "lucide-react";
import { MAX_COMMENT_LENGTH, validatePlainTextComment } from "../../services/discussionService";

interface CommentComposerProps {
  avatarUrl: string;
  studentIdentity: string;
  roleBadge?: "Project Creator" | "Project Team" | null;
  placeholder?: string;
  submitLabel?: string;
  replyToIdentity?: string | null;
  autoFocus?: boolean;
  compact?: boolean;
  showVisibilityNotice?: boolean;
  onCancel?: () => void;
  onSubmit: (sanitizedText: string) => { ok: boolean; error?: string } | void;
}

export const CommentComposer: React.FC<CommentComposerProps> = ({
  avatarUrl,
  studentIdentity,
  roleBadge = null,
  placeholder = "Share constructive feedback, ask technical questions, or suggest improvements...",
  submitLabel = "Post Comment",
  replyToIdentity = null,
  autoFocus = false,
  compact = false,
  showVisibilityNotice = false,
  onCancel,
  onSubmit,
}) => {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [focused, setFocused] = useState(autoFocus);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocus]);

  // Auto-expand textarea height cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const minH = compact ? 64 : 84;
    el.style.height = `${Math.max(minH, Math.min(el.scrollHeight, 260))}px`;
  }, [text, compact]);

  const trimmedLength = text.trim().length;
  const rawLength = text.length;
  const overLimit = rawLength > MAX_COMMENT_LENGTH;
  const canSubmit = trimmedLength > 0 && !overLimit && !submitting;

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const hasMedia =
      (e.clipboardData?.files && e.clipboardData.files.length > 0) ||
      items.some((item) => item.kind === "file" || item.type.startsWith("image/"));

    if (hasMedia) {
      e.preventDefault();
      setError(
        "Images, GIFs, stickers, and file attachments are not allowed. Build-X discussions are text-only.",
      );
      return;
    }
    setError(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLTextAreaElement>) => {
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      setError("File and media drops are disabled. Please write plain text feedback only.");
    }
  };

  const handleCancel = () => {
    setText("");
    setError(null);
    setFocused(false);
    if (onCancel) onCancel();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const validation = validatePlainTextComment(text);
    if (!validation.valid) {
      setError(validation.error || "Unable to post comment.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = onSubmit(validation.sanitized);
      if (result && result.ok === false) {
        // Preserve student's typed text on error so they can edit and retry
        setError(result.error || "Could not post your comment. Please try again.");
        setSubmitting(false);
        return;
      }
      setText("");
      setError(null);
      if (!compact) setFocused(false);
    } catch {
      setError("Something went wrong while posting. Your text has been preserved.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex items-start gap-3 ${
        compact
          ? "rounded-2xl border border-[#DCE8FF] bg-[#F8FAFF] p-3.5"
          : "rounded-2xl border border-[#DCE8FF] bg-white p-4 shadow-[0_6px_20px_rgba(15,23,42,0.04)] sm:p-5"
      }`}
    >
      <img
        src={avatarUrl}
        alt={studentIdentity}
        className={`${
          compact ? "h-8 w-8" : "h-10 w-10"
        } mt-0.5 shrink-0 rounded-full border border-[#CFE0FF] object-cover`}
      />

      <div className="min-w-0 flex-1">
        {/* Read-only auto-generated identity header */}
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold break-all text-[#0F172A]">{studentIdentity}</span>
          {roleBadge && (
            <span className="inline-flex items-center rounded-md border border-[#CFE0FF] bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-bold text-[#0055F5]">
              {roleBadge}
            </span>
          )}
          {replyToIdentity && (
            <span className="text-[11px] font-medium text-[#64748B]">
              Replying to <span className="font-semibold text-[#0055F5]">@{replyToIdentity}</span>
            </span>
          )}
        </div>

        {/* Plain-text auto-expanding textarea */}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError(null);
          }}
          onFocus={() => setFocused(true)}
          onPaste={handlePaste}
          onDrop={handleDrop}
          placeholder={placeholder}
          aria-label={compact ? "Write a reply" : "Write a project comment"}
          className={`w-full resize-none rounded-xl border bg-[#FBFDFF] px-3.5 py-2.5 text-sm leading-relaxed text-[#0F172A] transition-colors placeholder:text-[#94A3B8] focus:bg-white focus:outline-none ${
            error || overLimit
              ? "border-rose-400 focus:ring-2 focus:ring-rose-200"
              : "border-[#DCE8FF] focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/15"
          }`}
        />

        {/* Inline validation / media-rejection error */}
        {error && (
          <div
            role="alert"
            className="mt-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Footer controls: character counter + action buttons */}
        {(focused || text.length > 0 || compact) && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-[11px] font-semibold tabular-nums ${
                overLimit
                  ? "text-rose-600"
                  : rawLength > MAX_COMMENT_LENGTH - 120
                    ? "text-amber-600"
                    : "text-[#64748B]"
              }`}
            >
              {rawLength} / {MAX_COMMENT_LENGTH} characters
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancel}
                className="rounded-xl px-3.5 py-1.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0055F5] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0044CC] disabled:cursor-not-allowed disabled:bg-[#94A3B8]"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {submitting ? "Posting..." : submitLabel}
              </button>
            </div>
          </div>
        )}

        {/* Subtle visibility & plain-text notice */}
        {showVisibilityNotice && (
          <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#64748B]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0055F5]" aria-hidden="true" />
            <span>
              Your registered name and roll number (
              <span className="font-semibold text-[#334155]">{studentIdentity}</span>) will be
              visible to authenticated Build-X students. Plain text only — GIFs, stickers, and media
              attachments are disabled.
            </span>
          </p>
        )}
      </div>
    </form>
  );
};
