'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Building2,
} from 'lucide-react';
import type { OrganizationInvitation } from '@/types/buildx';

export default function ActivateOrganizationAccountPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = String(params?.token ?? '');

  const [loading, setLoading] = useState(true);
  const [valid, setValid] = useState(false);
  const [reason, setReason] = useState('');
  const [invitation, setInvitation] = useState<OrganizationInvitation | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkToken() {
      setLoading(true);
      try {
        const res = await fetch(`/api/auth/activate?token=${encodeURIComponent(token)}`);
        const data = (await res.json()) as {
          valid?: boolean;
          reason?: string;
          invitation?: OrganizationInvitation;
        };
        if (!active) return;
        setValid(Boolean(data.valid));
        setReason(data.reason ?? '');
        setInvitation(data.invitation ?? null);
      } catch {
        if (!active) return;
        setValid(false);
        setReason('Unable to verify activation link.');
      } finally {
        if (active) setLoading(false);
      }
    }
    if (token) void checkToken();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (password.trim().length < 8) {
      setErrorMsg('Choose a password with at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = (await res.json()) as {
        error?: string;
        invitation?: OrganizationInvitation;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? 'Failed to activate account.');
        return;
      }
      setActivated(true);
      const targetOrg = data.invitation?.organizationId
        ? `/organizations/${data.invitation.organizationId}`
        : '/organizations';
      setTimeout(() => {
        router.push(targetOrg);
        router.refresh();
      }, 1200);
    } catch {
      setErrorMsg('Network error while activating account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f7fc] p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-[#0b4ca6] to-[#1e6fe2] px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-blue-100">
                BuildXSVCE Leadership Portal
              </p>
              <h1 className="text-lg font-bold">Account Activation</h1>
            </div>
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="py-10 flex flex-col items-center gap-3 text-slate-600">
              <Loader2 className="h-7 w-7 animate-spin text-[#165ec6]" />
              <p className="text-sm font-medium">Verifying secure invitation link...</p>
            </div>
          ) : activated ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">Account Activated</h2>
              <p className="text-sm text-slate-600">
                Your password has been saved and you are now signed in. Redirecting to your
                Organization Management workspace...
              </p>
            </div>
          ) : !valid || !invitation ? (
            <div className="py-6 text-center space-y-3">
              <AlertCircle className="h-11 w-11 text-rose-500 mx-auto" />
              <h2 className="text-base font-bold text-slate-900">Invitation Unavailable</h2>
              <p className="text-sm text-slate-600">{reason || 'Invalid activation token.'}</p>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="mt-2 inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Return to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-2xl bg-blue-50/70 border border-blue-100 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#165ec6]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>{invitation.leadershipRole} Invitation</span>
                </div>
                <p className="text-sm font-bold text-slate-900">{invitation.name}</p>
                <p className="text-xs text-slate-600">{invitation.email}</p>
                <p className="text-xs text-slate-700 font-medium">
                  Organization: {invitation.organizationName ?? invitation.organizationId}
                  {invitation.domainName ? ` · Domain: ${invitation.domainName}` : ''}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Create Password (minimum 8 characters)
                </label>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter strong password"
                    required
                    minLength={8}
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  minLength={8}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#165ec6] py-2.5 text-sm font-semibold text-white hover:bg-[#124ea6] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Activate &amp; Open Organization Workspace
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
