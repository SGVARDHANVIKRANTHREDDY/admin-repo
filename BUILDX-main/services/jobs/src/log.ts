/** Structured JSON logs (Railway/Fly/Vercel log drains parse these). */
export function log(
  level: "info" | "warn" | "error",
  msg: string,
  meta: Record<string, unknown> = {},
) {
  const line = JSON.stringify({
    level,
    msg,
    time: new Date().toISOString(),
    service: "jobs",
    ...meta,
  });
  if (level === "error") console.error(line);
  else console.log(line);
}
