"use client";

import posthog from "posthog-js";
import * as React from "react";
import type { AnalyticsEvent, AnalyticsEvents } from "./events";

let enabled = false;

/**
 * PostHog wrapper (docs/adr/0005-analytics.md). No-ops when NEXT_PUBLIC_POSTHOG_KEY is unset,
 * the user has Do-Not-Track on, or hasn't accepted analytics cookies (DPDP / cookie consent).
 */
export function AnalyticsProvider({
  children,
  consent = false,
}: {
  children: React.ReactNode;
  consent?: boolean;
}) {
  React.useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const dnt = typeof navigator !== "undefined" && navigator.doNotTrack === "1";
    if (!key || dnt || !consent || enabled) return;
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://eu.i.posthog.com",
      person_profiles: "identified_only",
      capture_pageview: "history_change",
      persistence: "localStorage+cookie",
    });
    enabled = true;
  }, [consent]);
  return <>{children}</>;
}

export function track<E extends AnalyticsEvent>(event: E, props: AnalyticsEvents[E]) {
  if (enabled) posthog.capture(event, props);
}

export function identify(
  userId: string,
  traits?: Record<string, string | number | boolean | null>,
) {
  if (enabled) posthog.identify(userId, traits);
}
