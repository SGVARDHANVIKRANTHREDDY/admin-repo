import React from 'react';

export default function OrganizationDetailLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-44 rounded-3xl border border-slate-200/70 bg-white" />
      <div className="flex gap-2">
        <div className="h-9 w-28 rounded-xl bg-slate-200/70" />
        <div className="h-9 w-36 rounded-xl bg-slate-200/70" />
        <div className="h-9 w-28 rounded-xl bg-slate-200/70" />
      </div>
      <div className="h-80 rounded-2xl border border-slate-200/70 bg-white" />
    </div>
  );
}
