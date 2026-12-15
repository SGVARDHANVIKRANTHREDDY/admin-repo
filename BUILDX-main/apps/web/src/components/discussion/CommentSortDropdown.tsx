import React from "react";
import { ArrowUpDown } from "lucide-react";
import { CommentSortOption } from "../../types";

interface CommentSortDropdownProps {
  value: CommentSortOption;
  onChange: (value: CommentSortOption) => void;
}

export const CommentSortDropdown: React.FC<CommentSortDropdownProps> = ({ value, onChange }) => {
  return (
    <div className="inline-flex items-center gap-2 rounded-xl border border-[#DCE8FF] bg-[#F8FAFF] px-3 py-1.5">
      <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-[#0055F5]" aria-hidden="true" />
      <label htmlFor="discussion-sort-select" className="sr-only">
        Sort project comments
      </label>
      <select
        id="discussion-sort-select"
        value={value}
        onChange={(e) => onChange(e.target.value as CommentSortOption)}
        className="cursor-pointer bg-transparent pr-1 text-xs font-semibold text-[#1E293B] focus:outline-none sm:text-[13px]"
      >
        <option value="top">Top Comments</option>
        <option value="newest">Newest First</option>
        <option value="oldest">Oldest First</option>
      </select>
    </div>
  );
};
