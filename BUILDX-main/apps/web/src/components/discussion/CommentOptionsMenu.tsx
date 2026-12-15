import React, { useEffect, useRef, useState } from "react";
import { Flag, MoreVertical, Pencil, Trash2 } from "lucide-react";

interface CommentOptionsMenuProps {
  isOwner: boolean;
  alreadyReported: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onReport: () => void;
}

export const CommentOptionsMenu: React.FC<CommentOptionsMenuProps> = ({
  isOwner,
  alreadyReported,
  onEdit,
  onDelete,
  onReport,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Comment options"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
      >
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1.5 w-44 rounded-xl border border-[#E2E8F0] bg-white py-1.5 shadow-[0_12px_28px_rgba(15,23,42,0.12)]"
        >
          {isOwner ? (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onEdit();
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-semibold text-[#1E293B] transition-colors hover:bg-[#F4F8FF] hover:text-[#0055F5]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Comment
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete Comment
              </button>
            </>
          ) : (
            <button
              type="button"
              role="menuitem"
              disabled={alreadyReported}
              onClick={() => {
                setOpen(false);
                onReport();
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-semibold text-[#334155] transition-colors hover:bg-amber-50 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              {alreadyReported ? "Already Reported" : "Report Comment"}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
