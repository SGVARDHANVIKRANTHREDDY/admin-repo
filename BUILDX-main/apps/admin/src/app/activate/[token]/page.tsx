'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { OrganizationInvitation } from '@/types/buildx';

type Check = {
  valid?: boolean;
  needsSignIn?: boolean;
  reason?: string;
  invitation?: OrganizationInvitation;
};

export default function ActivateOrganizationAccountPage() {
  const token = String(useParams<{ token: string }>()?.token ?? '');
  const [check, setCheck] = useState<Check | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/auth/activate?token=${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then((res) => res.json() as Promise<Check>)
      .then((data) => active && setCheck(data))
      .catch(() => active && setCheck({ reason: 'Unable to verify activation link.' }));
    return () => {
      active = false;
    };
  }, [token]);

  async function accept() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as Check & { error?: string };
      if (!res.ok || !data.invitation) {
        setError(data.error ?? 'Failed to accept the invitation.');
        setBusy(false);
        return;
      }
      // Full load so the new role is picked up.
      window.location.assign(`/organizations/${encodeURIComponent(data.invitation.organizationId)}`);
    } catch {
      setError('Network error while accepting the invitation.');
      setBusy(false);
    }
  }

  const button = 'inline-block rounded-xl bg-[#165ec6] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60';

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-lg">
        <h1 className="text-lg font-bold text-slate-900">Leadership Invitation</h1>
        {!check ? (
          <p className="text-sm text-slate-600">Checking your invitation…</p>
        ) : check.needsSignIn ? (
          <>
            <p className="text-sm text-slate-600">{check.reason}</p>
            <a className={button} href={`/login?next=${encodeURIComponent(`/activate/${token}`)}`}>
              Sign in
            </a>
          </>
        ) : check.valid && check.invitation ? (
          <>
            <p className="text-sm text-slate-600">
              {check.invitation.name}, you are invited to lead {check.invitation.organizationName ?? 'an organization'}.
            </p>
            <button type="button" className={button} disabled={busy} onClick={() => void accept()}>
              {busy ? 'Accepting…' : 'Accept invitation'}
            </button>
          </>
        ) : (
          <p className="text-sm text-rose-600">{check.reason}</p>
        )}
        {error ? <p className="text-xs text-rose-600">{error}</p> : null}
      </div>
    </main>
  );
}
