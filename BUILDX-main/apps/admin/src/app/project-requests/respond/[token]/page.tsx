'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { ProjectRequest, ProjectRequestTeamMember } from '@/types/buildx';

type LookupPayload = {
  valid?: boolean;
  reason?: string;
  request?: Omit<ProjectRequest, 'teamMembers'> & {
    teamMembers: Array<Omit<ProjectRequestTeamMember, 'inviteToken'>>;
  };
  member?: Omit<ProjectRequestTeamMember, 'inviteToken'>;
};

export default function ProjectRequestRespondPage() {
  const token = String(useParams<{ token: string }>()?.token ?? '');
  const [data, setData] = useState<LookupPayload | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneDecision, setDoneDecision] = useState<'Approved' | 'Rejected' | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/project-requests/respond?token=${encodeURIComponent(token)}`, {
      cache: 'no-store',
    })
      .then((res) => res.json() as Promise<LookupPayload>)
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch(() => {
        if (active) setData({ valid: false, reason: 'Unable to load project team invitation.' });
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function submitDecision(decision: 'Approved' | 'Rejected') {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/project-requests/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, decision, note: note.trim() || undefined }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? 'Failed to record your response.');
        return;
      }
      setDoneDecision(decision);
    } catch {
      setError('Network error while submitting your response.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f7fc] p-4">
      <div className="w-full max-w-lg space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="space-y-1 text-center">
          <p className="font-mono text-xs font-bold text-[#165ec6]">BUILDX PROJECT TEAM INVITATION</p>
          <h1 className="text-lg font-bold text-slate-900">Team Participation Request</h1>
        </div>

        {!data ? (
          <p className="text-center text-sm text-slate-600">Loading invitation details…</p>
        ) : !data.valid || !data.request || !data.member ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-sm text-rose-700">
            {data.reason ?? 'Invalid or expired invitation link.'}
          </p>
        ) : doneDecision ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
            {doneDecision === 'Approved' ? (
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            ) : (
              <XCircle className="mx-auto h-10 w-10 text-rose-600" />
            )}
            <h2 className="text-base font-bold text-slate-900">
              You have {doneDecision.toLowerCase()} this project request
            </h2>
            <p className="text-xs text-slate-600">
              Your response for <strong>{data.request.ideaTitle}</strong> ({data.request.requestCode}) has been recorded and is now visible to the requester and BuildX Admin.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border border-blue-100 bg-[#f8faff] p-4 space-y-2">
              <p className="font-mono text-[11px] font-bold text-[#165ec6]">
                {data.request.requestCode} · {data.request.category} · {data.request.departmentCode}
              </p>
              <h2 className="text-base font-bold text-slate-900">{data.request.ideaTitle}</h2>
              <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
                {data.request.description}
              </p>
              <p className="pt-1 text-slate-500">
                Requested by <strong className="text-slate-800">{data.request.requesterName}</strong>{' '}
                ({data.request.requesterStudentId})
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
              <p className="text-slate-700">
                Invited Member: <strong>{data.member.name}</strong> ({data.member.rollNumber})
              </p>
              <p className="text-slate-500">
                Current Status: <strong>{data.member.responseStatus}</strong>
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="resp-note" className="block font-medium text-slate-700">
                Optional Note / Reason
              </label>
              <textarea
                id="resp-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a quick note for your teammate or admin..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void submitDecision('Rejected')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
                Reject Request
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void submitDecision('Approved')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#165ec6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#124fa8] disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve &amp; Join Team
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
