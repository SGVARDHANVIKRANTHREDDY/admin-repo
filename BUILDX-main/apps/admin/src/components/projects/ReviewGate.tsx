'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { useBuildX } from '@/context/BuildXContext';
import type { ProjectSubmission } from '@/types/buildx';

/** Shows the decision buttons only to the reviewer who started the review. */
export function ReviewGate({
  project,
  children,
}: {
  project: ProjectSubmission;
  children: React.ReactNode;
}) {
  const { state, refreshState, showToast } = useBuildX();
  const [busy, setBusy] = React.useState(false);
  const me = state.currentUser;
  const owner = project.reviewClaimedById;
  const decided = project.status === 'Approved' || project.status === 'Rejected';

  const send = async (release: boolean) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(project.id)}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ release }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        showToast(data.error ?? 'Unable to update the review.', 'error');
      }
      await refreshState();
    } catch {
      showToast('Network error while updating the review.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const release = (
    <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void send(true)} className="text-xs">
      Release
    </Button>
  );

  if (owner && owner === me?.id) {
    return (
      <>
        {children}
        {release}
      </>
    );
  }
  if (owner) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
        Reviewing: {project.reviewClaimedByName ?? 'another reviewer'}
        {me?.role === 'super_admin' ? release : null}
      </span>
    );
  }
  if (decided && me?.role !== 'super_admin') return null;
  return (
    <Button type="button" size="sm" disabled={busy} onClick={() => void send(false)} className="text-xs">
      Start Review
    </Button>
  );
}
