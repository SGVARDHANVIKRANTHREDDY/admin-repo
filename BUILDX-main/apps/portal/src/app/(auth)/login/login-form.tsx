"use client";

import { Button } from "@buildx/ui/components/button";
import { FormField } from "@buildx/ui/components/form-field";
import { Input } from "@buildx/ui/components/input";
import { Separator } from "@buildx/ui/components/misc";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { firstError } from "@/lib/action-errors";
import {
  devPasswordAction,
  googleSignInAction,
  passwordLoginAction,
  sendOtpAction,
  verifyOtpAction,
} from "./actions";

type Props = {
  next: string;
  initialError?: string;
  domains: string[];
  googleEnabled: boolean;
  devPasswordEnabled: boolean;
};

export function LoginForm({ next, initialError, googleEnabled, devPasswordEnabled }: Props) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(initialError);

  const send = useAction(sendOtpAction, {
    onSuccess: ({ data }) => {
      setSentTo(data?.email ?? email);
      setError(undefined);
    },
    onError: ({ error }) => setError(firstError(error)),
  });
  const verify = useAction(verifyOtpAction, {
    onError: ({ error }) => setError(firstError(error)),
  });
  const google = useAction(googleSignInAction, {
    onError: ({ error }) => setError(firstError(error)),
  });
  const dev = useAction(devPasswordAction, { onError: ({ error }) => setError(firstError(error)) });
  const password = useAction(passwordLoginAction, {
    onError: ({ error }) => setError(firstError(error)),
  });

  if (sentTo) {
    return (
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const token = String(new FormData(e.currentTarget).get("token") ?? "");
          verify.execute({ email: sentTo, token, next });
        }}
      >
        <p className="text-muted-foreground text-sm">
          We sent a code to <span className="text-foreground font-medium">{sentTo}</span>. It
          expires in 10 minutes.
        </p>
        <FormField id="token" label="6-digit code" error={error}>
          <Input
            name="token"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            autoFocus
            required
          />
        </FormField>
        <Button type="submit" disabled={verify.isPending}>
          {verify.isPending ? "Verifying…" : "Verify and sign in"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setSentTo(null)}>
          Use a different email
        </Button>
      </form>
    );
  }

  return (
    <div className="grid gap-5">
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          send.execute({ email, next });
        }}
      >
        <FormField id="email" label="College email" error={error}>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@svce.edu.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </FormField>
        <Button type="submit" disabled={send.isPending}>
          {send.isPending ? "Sending…" : "Send code"}
        </Button>
      </form>

      {googleEnabled ? (
        <>
          <div className="text-muted-foreground flex items-center gap-3 text-xs">
            <Separator className="flex-1" /> or <Separator className="flex-1" />
          </div>
          <Button
            variant="outline"
            disabled={google.isPending}
            onClick={() => google.execute({ next })}
          >
            Continue with Google (college account)
          </Button>
        </>
      ) : null}

      <details className="rounded-md border p-3 text-sm">
        <summary className="cursor-pointer font-medium">Sign in with password</summary>
        <form
          className="mt-3 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            password.execute({
              email: String(form.get("passwordEmail") ?? ""),
              password: String(form.get("password") ?? ""),
              next,
            });
          }}
        >
          <FormField id="passwordEmail" label="College email">
            <Input
              id="passwordEmail"
              name="passwordEmail"
              type="email"
              autoComplete="email"
              placeholder="you@svce.edu.in"
              required
            />
          </FormField>
          <FormField id="password" label="Password">
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </FormField>
          <Button type="submit" variant="secondary" disabled={password.isPending}>
            {password.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </details>

      {devPasswordEnabled ? (
        <details className="rounded-md border border-dashed p-3 text-sm">
          <summary className="cursor-pointer font-medium">Dev login (seeded users)</summary>
          <form
            className="mt-3 grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              dev.execute({
                email: String(fd.get("devEmail")),
                password: String(fd.get("devPassword")),
                next,
              });
            }}
          >
            <FormField id="devEmail" label="Email">
              <Input name="devEmail" type="email" />
            </FormField>
            <FormField id="devPassword" label="Password" description="See supabase/seed.sql">
              <Input name="devPassword" type="password" />
            </FormField>
            <Button type="submit" variant="secondary" disabled={dev.isPending}>
              Sign in with password
            </Button>
          </form>
        </details>
      ) : null}
    </div>
  );
}
