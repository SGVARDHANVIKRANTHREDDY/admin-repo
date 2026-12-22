'use client';

import { PasswordInput } from '@/components/ui/password-input';
import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { KeyRound, LogIn, LogOut, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input-primitives';
import { Toaster } from '@/components/ui/sonner';
import { useBuildX } from '@/context/BuildXContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { DocumentationModal } from '@/components/modals/DocumentationModal';
import { GlobalCommandPalette } from '@/components/modals/GlobalCommandPalette';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    route,
    activePageKey,
    isSignedOut,
    authSessionState,
    pendingAuthEmail,
    resumeSession,
    requestPasswordReset,
    signOut,
  } = useBuildX();
  const [identifier, setIdentifier] = useState(
    state.currentUser?.email ?? pendingAuthEmail ?? '',
  );
  const [password, setPassword] = useState('');
  const [signInError, setSignInError] = useState('');
  const [signInNotice, setSignInNotice] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-page', activePageKey);
  }, [activePageKey]);

  if (
    route.startsWith('/verify') ||
    route.startsWith('/activate') ||
    route.startsWith('/login') ||
    route.startsWith('/forbidden')
  ) {
    return (
      <div className="min-h-screen bg-[#f4f7fc] text-slate-900">
        {children}
        <Toaster position="bottom-right" />
      </div>
    );
  }

  if (isSignedOut) {
    const platformName = state.settings.general.platformName || 'BuildX';
    const platformHandle = platformName.trim().toLowerCase() || 'buildx';
    const needsPassword = Boolean(state.hasCustomPassword);

    const handleSignIn = async (e: React.FormEvent) => {
      e.preventDefault();
      setSignInError('');
      setSignInNotice('');
      setSigningIn(true);
      const res = await resumeSession(
        password || undefined,
        identifier.trim() || undefined,
      );
      setSigningIn(false);
      if (!res.ok) {
        setSignInError(res.error ?? 'Authentication failed.');
      } else {
        setPassword('');
      }
    };

    const handleResetRequest = async (e: React.FormEvent) => {
      e.preventDefault();
      setSignInError('');
      setSignInNotice('');
      setSendingReset(true);
      const res = await requestPasswordReset(identifier.trim());
      setSendingReset(false);
      if (!res.ok) {
        setSignInError(res.error ?? 'Unable to send password reset email.');
      } else {
        setSignInNotice(
          res.message ??
            'If an active BuildX account exists for that email, a password reset link has been sent.',
        );
      }
    };

    const showProfileStatusBanner =
      authSessionState === 'missing_profile' || authSessionState === 'inactive_profile';

    return (
      <div
        data-page={activePageKey}
        className="flex min-h-screen items-center justify-center bg-[#f4f7fc] p-4 text-slate-900"
      >
        <Card className="w-full max-w-md rounded-2xl border-slate-200/80 shadow-sm">
          <CardContent className="space-y-5 px-6 py-8">
            <div className="space-y-2 text-center">
              <Image
                src="/assets/brand_buildx_x_mark.png"
                alt={platformName}
                width={44}
                height={44}
                className="mx-auto h-11 w-11 object-contain"
              />
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
                Sign in to {platformName}
              </h1>
              <p className="text-xs leading-relaxed text-slate-600">
                Authenticate with your institutional email address or student ID registered in{' '}
                {platformName}.
              </p>
            </div>
            {showProfileStatusBanner && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="font-semibold">
                      {authSessionState === 'inactive_profile'
                        ? 'Account Deactivated or Suspended'
                        : 'Profile Provisioning Pending'}
                    </p>
                    <p className="leading-relaxed text-amber-900/90">
                      {authSessionState === 'inactive_profile'
                        ? `The BuildX profile for ${pendingAuthEmail ?? 'your account'} is currently inactive. Ask a Super Admin to reactivate your account.`
                        : `Authenticated as ${pendingAuthEmail ?? 'your account'}, but no BuildX profile exists for this email yet. Self-registration cannot assign institutional roles—ask a Super Admin to provision your account.`}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void signOut()}
                      className="mt-1 h-7 gap-1.5 bg-white text-[11px]"
                    >
                      <LogOut className="h-3 w-3" />
                      Sign out and switch account
                    </Button>
                  </div>
                </div>
              </div>
            )}
            {resetMode ? (
              <form onSubmit={handleResetRequest} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email" className="text-xs">
                    Institutional email address
                  </Label>
                  <Input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (signInError) setSignInError('');
                    }}
                    placeholder={`superadmin@${platformHandle}.edu`}
                  />
                  {signInError && (
                    <p className="text-xs font-medium text-rose-600">{signInError}</p>
                  )}
                  {signInNotice && (
                    <p className="text-xs font-medium text-emerald-700">{signInNotice}</p>
                  )}
                </div>
                <Button type="submit" disabled={sendingReset} className="w-full gap-2 text-xs">
                  <KeyRound className="h-3.5 w-3.5" />
                  {sendingReset ? 'Sending reset link…' : 'Send Password Reset Link'}
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(false);
                    setSignInError('');
                    setSignInNotice('');
                  }}
                  className="block w-full text-center text-xs font-medium text-[#1a73e8] hover:underline"
                >
                  Back to sign in
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="signin-identifier" className="text-xs">
                    Account email or Student ID
                  </Label>
                  <Input
                    id="signin-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (signInError) setSignInError('');
                    }}
                    placeholder={`superadmin@${platformHandle}.edu`}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="signin-password" className="text-xs">
                      Password {needsPassword ? '(required)' : '(if configured)'}
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetMode(true);
                        setSignInError('');
                        setSignInNotice('');
                      }}
                      className="text-[11px] font-medium text-[#1a73e8] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <PasswordInput
                    id="signin-password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (signInError) setSignInError('');
                    }}
                    placeholder={
                      needsPassword
                        ? 'Enter your account password'
                        : 'Enter password if configured'
                    }
                  />
                  {signInError && (
                    <p className="text-xs font-medium text-rose-600">{signInError}</p>
                  )}
                </div>
                <Button type="submit" disabled={signingIn} className="w-full gap-2 text-xs">
                  <LogIn className="h-3.5 w-3.5" />
                  {signingIn ? 'Signing in…' : 'Sign in to Console'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
        <Toaster position="bottom-right" />
      </div>
    );
  }

  return (
    <div
      data-page={activePageKey}
      className="flex min-h-screen bg-[#f4f7fc] text-slate-900"
    >
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 sm:p-6 lg:px-8">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
      <GlobalCommandPalette />
      <DocumentationModal />
      <Toaster position="bottom-right" />
    </div>
  );
}
