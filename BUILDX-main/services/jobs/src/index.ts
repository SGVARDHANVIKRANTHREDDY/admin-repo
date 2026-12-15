import { getEmailProvider } from "@buildx/email";
import { consumeCertificates } from "./handlers/certificates";
import { drainEmailOutbox } from "./handlers/outbox";
import { createJobsDb } from "./db";
import { log } from "./log";

/**
 * BuildX background worker.
 *   tsx src/index.ts all            # long-running loop (Railway / Fly / any container)
 *   tsx src/index.ts outbox --once  # single pass (cron / GitHub Actions / tests)
 * Jobs: outbox (email delivery), certificates (pgmq consumer). Each pass is recorded in job_runs.
 */
const [command = "all", ...flags] = process.argv.slice(2);
const once = flags.includes("--once");
const POLL_MS = Number(process.env.JOBS_POLL_MS ?? 5000);

if (process.env.DEV_AUTH_BYPASS === "true" && process.env.NODE_ENV !== "production") {
  log("info", "DEV_AUTH_BYPASS is on (no database), so there are no jobs to run. Exiting.", {
    hint: "Connect Supabase and set DEV_AUTH_BYPASS=false in .env.local to run jobs.",
  });
  process.exit(0);
}

const db = createJobsDb();
const provider = getEmailProvider(process.env);
const cfg = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "https://buildxsvce.me",
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "https://app.buildxsvce.me",
  hashSecret: process.env.CERTIFICATE_HMAC_SECRET ?? "",
};
if (!cfg.hashSecret) throw new Error("CERTIFICATE_HMAC_SECRET is required");

const jobs: Record<string, () => Promise<Record<string, number>>> = {
  outbox: () =>
    drainEmailOutbox({ db, provider, unsubscribeSecret: process.env.UNSUBSCRIBE_SECRET }),
  certificates: () => consumeCertificates(db, cfg),
};

async function runJob(name: string) {
  const { data: run } = await db
    .from("job_runs")
    .insert({ job: name, status: "running" })
    .select("id")
    .single();
  try {
    const result = await jobs[name]!();
    const busy = Object.values(result).some((v) => v > 0);
    if (busy) log("info", `${name} pass`, result);
    if (run)
      await db
        .from("job_runs")
        .update({ status: "succeeded", finished_at: new Date().toISOString(), meta: result })
        .eq("id", run.id);
    return busy;
  } catch (e) {
    log("error", `${name} failed`, { error: String(e) });
    if (run)
      await db
        .from("job_runs")
        .update({
          status: "failed",
          finished_at: new Date().toISOString(),
          error: String(e).slice(0, 2000),
        })
        .eq("id", run.id);
    return false;
  }
}

const selected = command === "all" ? Object.keys(jobs) : [command];
for (const name of selected)
  if (!jobs[name])
    throw new Error(`Unknown job "${name}". Use: all | ${Object.keys(jobs).join(" | ")}`);

let stopping = false;
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => (stopping = true));

log("info", "jobs worker started", { jobs: selected, once });
do {
  const results = await Promise.all(selected.map(runJob));
  // Busy → go again immediately; idle → sleep.
  if (!once && !results.some(Boolean)) await new Promise((r) => setTimeout(r, POLL_MS));
} while (!once && !stopping);
log("info", "jobs worker stopped");
