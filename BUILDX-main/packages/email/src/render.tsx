import { render } from "@react-email/render";
import type * as React from "react";
import { defaultUrls, type Urls } from "./components/layout";
import { type TemplateKey, type TemplateProps, templates } from "./registry";

export function urlsFromEnv(): Urls {
  return {
    site: process.env.NEXT_PUBLIC_SITE_URL ?? defaultUrls.site,
    app: process.env.NEXT_PUBLIC_APP_URL ?? defaultUrls.app,
    admin: process.env.NEXT_PUBLIC_ADMIN_URL ?? defaultUrls.admin,
  };
}

/** Render a code template to { subject, html, text }. */
export async function renderTemplate<K extends TemplateKey>(
  key: K,
  props: TemplateProps<K>,
  opts: { urls?: Urls; unsubscribeUrl?: string | null } = {},
) {
  const entry = templates[key];
  const merged = {
    ...props,
    urls: opts.urls ?? urlsFromEnv(),
    unsubscribeUrl: opts.unsubscribeUrl ?? null,
  };
  // The registry is keyed by template; erase the per-template generics at this boundary.
  const Component = entry.component as unknown as React.ComponentType<Record<string, unknown>>;
  const subjectFn = entry.subject as unknown as (p: Record<string, unknown>) => string;
  const element = <Component {...(merged as Record<string, unknown>)} />;
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { subject: subjectFn(merged as Record<string, unknown>), html, text };
}

/** Replace {{variables}} in DB-stored (editable) templates. Unknown variables are left empty. */
export function interpolate(
  template: string,
  vars: Record<string, string | number | null | undefined>,
) {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, name: string) => {
    const v = vars[name];
    return v === null || v === undefined
      ? ""
      : String(v).replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
  });
}
