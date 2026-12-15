import "server-only";
import { env } from "@/env";

/** Ask the public site to drop cached pages after publish/unpublish (apps/web/src/app/api/revalidate). */
export async function revalidateSite(tags: string[]) {
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/api/revalidate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.REVALIDATE_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ tags }),
    });
    if (!res.ok) console.error("[revalidateSite] failed", res.status);
  } catch (e) {
    // Non-fatal: cacheLife("hours") bounds staleness anyway.
    console.error("[revalidateSite] error", e);
  }
}
