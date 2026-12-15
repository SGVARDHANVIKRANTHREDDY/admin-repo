"use client";

import { Button } from "@buildx/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@buildx/ui/components/card";
import { FormField } from "@buildx/ui/components/form-field";
import { Input } from "@buildx/ui/components/input";
import { useAction } from "next-safe-action/hooks";
import { useEffect, useState } from "react";
import Link from "next/link";
import { firstError } from "@/lib/action-errors";
import { signupAction } from "./actions";

export default function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const [next, setNext] = useState("/");
  const [error, setError] = useState<string>();
  const signup = useAction(signupAction, {
    onError: ({ error: actionError }) => setError(firstError(actionError)),
  });

  useEffect(() => {
    void searchParams.then((params) => {
      if (typeof params.next === "string") setNext(params.next);
    });
  }, [searchParams]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create your BuildX student account</CardTitle>
        <CardDescription>
          Registration is limited to verified `@svce.edu.in` email addresses.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const value = (name: string) => String(form.get(name) ?? "");
            signup.execute({
              fullName: value("fullName"),
              email: value("email").toLowerCase(),
              rollNumber: value("rollNumber").toUpperCase(),
              phoneNumber: value("phoneNumber"),
              password: value("password"),
              confirmPassword: value("confirmPassword"),
              next,
            });
          }}
        >
          {error ? (
            <p role="alert" className="text-danger text-sm">
              {error}
            </p>
          ) : null}
          <FormField id="fullName" label="Full name">
            <Input id="fullName" name="fullName" required minLength={2} maxLength={120} />
          </FormField>
          <FormField id="email" label="SVCE email">
            <Input id="email" name="email" type="email" placeholder="you@svce.edu.in" required />
          </FormField>
          <FormField id="rollNumber" label="Roll number">
            <Input id="rollNumber" name="rollNumber" required minLength={6} maxLength={32} />
          </FormField>
          <FormField id="phoneNumber" label="Phone number">
            <Input id="phoneNumber" name="phoneNumber" type="tel" placeholder="+91..." required />
          </FormField>
          <FormField id="password" label="Password">
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
            />
          </FormField>
          <FormField id="confirmPassword" label="Confirm password">
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
            />
          </FormField>
          <Button type="submit" disabled={signup.isPending}>
            {signup.isPending ? "Creating account..." : "Create account"}
          </Button>
          <p className="text-muted-foreground text-center text-sm">
            Already have an account?{" "}
            <Link className="underline" href="/login">
              Sign in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
