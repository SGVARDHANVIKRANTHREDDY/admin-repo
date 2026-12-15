import { Suspense } from 'react';
import { TicketsPage } from '@/components/views/TicketsPage';

export default function TicketsRoutePage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading Ticket Management…</div>}>
      <TicketsPage />
    </Suspense>
  );
}
