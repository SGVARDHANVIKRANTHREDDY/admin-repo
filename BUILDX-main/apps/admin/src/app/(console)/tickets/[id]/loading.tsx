import React from 'react';

export default function TicketDetailLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-24 rounded-2xl border border-slate-200/70 bg-white" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="h-96 rounded-2xl border border-slate-200/70 bg-white lg:col-span-2" />
        <div className="h-72 rounded-2xl border border-slate-200/70 bg-white" />
      </div>
    </div>
  );
}
