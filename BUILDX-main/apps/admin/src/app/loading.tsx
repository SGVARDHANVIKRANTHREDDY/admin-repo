import React from 'react';

export default function AppLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-32 rounded-3xl bg-gradient-to-r from-blue-50 to-slate-100 border border-slate-200/70" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-24 rounded-2xl border border-slate-200/70 bg-white" />
        <div className="h-24 rounded-2xl border border-slate-200/70 bg-white" />
        <div className="h-24 rounded-2xl border border-slate-200/70 bg-white" />
        <div className="h-24 rounded-2xl border border-slate-200/70 bg-white" />
      </div>
      <div className="h-72 rounded-2xl border border-slate-200/70 bg-white" />
    </div>
  );
}
