"use client";

import { PasswordInput } from '@/components/ui/password-input';
import React, { useState } from "react";
import Image from "next/image";
import { KeyRound, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input-primitives";

export function LoginCard({
  nextPath,
  portalHref,
}: {
  nextPath: string;
  portalHref?: string;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetMode, setResetMode] = useState(false);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password: password || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Authentication failed.");
        return;
      }
      // Full load: BuildXProvider keeps its first "signed out" state across client navigation.
      const target = new URL(nextPath, window.location.origin);
      window.location.assign(target.origin === window.location.origin ? target.href : "/");
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to send password reset email.");
        return;
      }
      setNotice(
        data.message ??
          "If an active BuildX account exists for that email, a password reset link has been sent.",
      );
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-[#f4f7fc] p-4 text-slate-900">
      <Card className="w-full max-w-md rounded-2xl border-slate-200/80 shadow-sm">
        <CardContent className="space-y-5 px-6 py-8">
          <div className="space-y-2 text-center">
            <Image
              src="/assets/brand_buildx_x_mark.png"
              alt="BuildX"
              width={44}
              height={44}
              className="mx-auto h-11 w-11 object-contain"
            />
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
              Sign in to BuildX Admin
            </h1>
            <p className="text-xs leading-relaxed text-slate-600">
              Authenticate with your institutional email address or student ID registered in BuildX.
            </p>
          </div>

          {!resetMode ? (
            <form onSubmit={handleSignIn} className="space-y-3.5 text-left">
              <div className="space-y-1.5">
                <Label htmlFor="login-identifier" className="text-xs">
                  Email or Student ID
                </Label>
                <Input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="admin@buildx.edu"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-password" className="text-xs">
                  Password
                </Label>
                <PasswordInput
                  id="login-password"
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error ? <p className="text-xs text-rose-600">{error}</p> : null}
              {notice ? <p className="text-xs text-emerald-700">{notice}</p> : null}
              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-[#1a73e8] text-white hover:bg-[#1557b0]"
              >
                <LogIn className="mr-1.5 h-4 w-4" />
                {loading ? "Signing in…" : "Sign in"}
              </Button>
              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setNotice("");
                    setResetMode(true);
                  }}
                  className="text-slate-600 underline hover:text-slate-900"
                >
                  Forgot password?
                </button>
                {portalHref ? (
                  <a href={portalHref} className="text-[#1a73e8] underline hover:text-[#1557b0]">
                    Portal SSO
                  </a>
                ) : null}
              </div>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-3.5 text-left">
              <div className="space-y-1.5">
                <Label htmlFor="reset-email" className="text-xs">
                  Account Email
                </Label>
                <Input
                  id="reset-email"
                  type="email"
                  placeholder="you@svce.ac.in"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
              {error ? <p className="text-xs text-rose-600">{error}</p> : null}
              {notice ? <p className="text-xs text-emerald-700">{notice}</p> : null}
              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-[#1a73e8] text-white hover:bg-[#1557b0]"
              >
                <KeyRound className="mr-1.5 h-4 w-4" />
                {loading ? "Sending…" : "Send reset link"}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setNotice("");
                  setResetMode(false);
                }}
                className="block w-full text-center text-xs text-slate-600 underline hover:text-slate-900"
              >
                Back to sign in
              </button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
