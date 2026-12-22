'use client';

import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input-primitives';
import { useBuildX } from '@/context/BuildXContext';
import { validateChangePasswordInput } from '@/lib/analytics';

export function AccountSessionCard({
  minPasswordLength,
  requireSpecialChars,
}: {
  minPasswordLength: number;
  requireSpecialChars: boolean;
}) {
  const { state, changePassword, signOut } = useBuildX();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const platformHandle = state.settings.general.platformName.trim().toLowerCase() || 'buildx';

  const activeName = state.currentUser?.name ?? 'Admin User';
  const activeEmail = state.currentUser?.email || `admin@${platformHandle}.edu`;
  const activeRoleLabel = state.currentUser?.role
    ? state.currentUser.role
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ')
    : 'Staff';

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateChangePasswordInput({
      newPassword,
      confirmPassword,
      minLength: minPasswordLength,
      requireSpecialChars,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setSubmitting(true);
    const ok = await changePassword(newPassword, confirmPassword);
    setSubmitting(false);
    if (ok) {
      setNewPassword('');
      setConfirmPassword('');
      setShowNew(false);
      setShowConfirm(false);
      setErrors({});
    }
  };

  return (
    <Card id="account" className="shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <KeyRound className="h-4 w-4 text-[var(--bx-accent)]" />
          Account &amp; Password
        </CardTitle>
        <CardDescription className="text-xs">
          Change your account password or sign out of the current admin session.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form onSubmit={handlePasswordSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-password" className="text-xs">
                New password
              </Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showNew ? 'text' : 'password'}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setErrors((prev) => ({ ...prev, newPassword: '' }));
                  }}
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showNew ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              {errors.newPassword && (
                <p className="text-xs font-medium text-rose-600">{errors.newPassword}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-password" className="text-xs">
                Confirm new password
              </Label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setErrors((prev) => ({ ...prev, confirmPassword: '' }));
                  }}
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showConfirm ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="text-xs font-medium text-rose-600">{errors.confirmPassword}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-500">
                Minimum {minPasswordLength} characters
                {requireSpecialChars ? ' with at least one number and one special character' : ''}.
              </p>
              {state.passwordLastUpdated && (
                <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Password last changed {state.passwordLastUpdated}
                </p>
              )}
            </div>
            <Button type="submit" disabled={submitting} className="text-xs">
              {submitting ? 'Updating…' : 'Change password'}
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <div>
            <p className="text-xs font-semibold text-slate-900">Active session</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Signed in as <span className="font-medium text-slate-700">{activeName}</span> ({activeEmail}) · {activeRoleLabel}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void signOut()}
            className="gap-1.5 border-rose-200 bg-white text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
