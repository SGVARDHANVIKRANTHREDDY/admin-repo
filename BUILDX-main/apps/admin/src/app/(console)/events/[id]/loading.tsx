import React from 'react';

export default function EventDetailLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-40 rounded-3xl border border-slate-200/70 bg-white" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="h-20 rounded-2xl border border-slate-200/70 bg-white" />
        <div className="h-20 rounded-2xl border border-slate-200/70 bg-white" />
        <div className="h-20 rounded-2xl border border-slate-200/70 bg-white" />
        <div className="h-20 rounded-2xl border border-slate-200/70 bg-white" />
      </div>
      <div className="h-80 rounded-2xl border border-slate-200/70 bg-white" />
    </div>
  );
}
