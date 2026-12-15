import React from "react";
import { AlertCircle, LoaderCircle, RotateCw } from "lucide-react";

interface ProjectResultsStateProps {
  loading: boolean;
  error: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  onRetry?: () => void;
}

export const ProjectResultsState: React.FC<ProjectResultsStateProps> = ({
  loading,
  error,
  emptyTitle = "No approved projects have been published yet",
  emptyDescription = "Check back later to discover student innovations.",
  onRetry,
}) => {
  if (!loading && !error) {
    return (
      <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-10 text-center" role="status">
        <h2 className="font-display text-lg font-bold text-[#0B1026]">{emptyTitle}</h2>
        <p className="text-sm text-slate-500">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-10 text-center"
      role={loading ? "status" : "alert"}
      aria-live={loading ? "polite" : "assertive"}
    >
      {loading ? (
        <>
          <LoaderCircle className="mx-auto h-6 w-6 animate-spin text-[#0055F5]" aria-hidden="true" />
          <p className="font-semibold text-[#0B1026]">Loading approved projects…</p>
        </>
      ) : (
        <>
          <AlertCircle className="mx-auto h-6 w-6 text-rose-600" aria-hidden="true" />
          <p className="font-semibold text-[#0B1026]">Project data is temporarily unavailable</p>
          <p className="text-sm text-slate-500">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0055F5] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0043B3]"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          )}
        </>
      )}
    </div>
  );
};
