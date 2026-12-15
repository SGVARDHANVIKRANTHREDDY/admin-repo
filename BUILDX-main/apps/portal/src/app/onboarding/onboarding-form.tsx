"use client";

import { Button } from "@buildx/ui/components/button";
import { FormField } from "@buildx/ui/components/form-field";
import { Input, Textarea } from "@buildx/ui/components/input";
import { useAction } from "next-safe-action/hooks";
import { fieldError, firstError } from "@/lib/action-errors";
import { completeOnboardingAction } from "./actions";

export function OnboardingForm({
  defaults,
}: {
  defaults: { fullName: string; rollNumber: string; phoneNumber: string };
}) {
  const { execute, result, isPending } = useAction(completeOnboardingAction);
  const fe = (k: string) => fieldError(result, k);

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const s = (k: string) => String(fd.get(k) ?? "");
        execute({
          fullName: s("fullName"),
          rollNumber: s("rollNumber"),
          phoneNumber: s("phoneNumber"),
          skills: s("skills")
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
          githubUrl: s("githubUrl"),
          linkedinUrl: s("linkedinUrl"),
          bio: s("bio") || undefined,
          consent: fd.get("consent") === "on" ? true : (false as unknown as true),
        });
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="fullName" label="Full name" error={fe("fullName")}>
          <Input name="fullName" defaultValue={defaults.fullName} autoComplete="name" required />
        </FormField>
        <FormField
          id="rollNumber"
          label="Roll / register number"
          description="Only visible to staff."
          error={fe("rollNumber")}
        >
          <Input name="rollNumber" defaultValue={defaults.rollNumber} required />
        </FormField>
        <FormField id="phoneNumber" label="Phone number">
          <Input
            name="phoneNumber"
            type="tel"
            placeholder="+91 98..."
            defaultValue={defaults.phoneNumber}
            required
          />
        </FormField>
        <FormField
          id="skills"
          label="Skills"
          description="Comma separated, e.g. React, Flutter, ML"
          error={fe("skills")}
        >
          <Input name="skills" />
        </FormField>
        <FormField id="githubUrl" label="GitHub URL" error={fe("githubUrl")}>
          <Input name="githubUrl" type="url" placeholder="https://github.com/…" />
        </FormField>
        <FormField id="linkedinUrl" label="LinkedIn URL" error={fe("linkedinUrl")}>
          <Input name="linkedinUrl" type="url" placeholder="https://linkedin.com/in/…" />
        </FormField>
      </div>
      <FormField id="bio" label="Short bio" error={fe("bio")}>
        <Textarea name="bio" rows={3} maxLength={500} />
      </FormField>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="consent" className="mt-1 size-4" required />
        <span>
          I agree to the{" "}
          <a
            className="underline"
            href={`${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/legal/privacy`}
            target="_blank"
            rel="noreferrer"
          >
            privacy policy
          </a>{" "}
          and{" "}
          <a
            className="underline"
            href={`${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/legal/code-of-conduct`}
            target="_blank"
            rel="noreferrer"
          >
            code of conduct
          </a>
          .
        </span>
      </label>
      {result.serverError || fe("consent") ? (
        <p role="alert" className="text-danger text-sm font-medium">
          {fe("consent") ?? firstError(result)}
        </p>
      ) : null}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Saving…" : "Finish setup"}
      </Button>
    </form>
  );
}
