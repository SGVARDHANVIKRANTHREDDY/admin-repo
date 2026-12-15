const LOCALE = "en-IN";
const TZ = "Asia/Kolkata";

export function formatDate(
  d: string | Date | null | undefined,
  style: "short" | "medium" | "long" = "medium",
) {
  if (!d) return "—";
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: style, timeZone: TZ }).format(new Date(d));
}

export function formatDateTime(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Intl.DateTimeFormat(LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TZ,
  }).format(new Date(d));
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
  ["second", 1],
];

export function timeAgo(d: string | Date, now: Date = new Date()) {
  const diff = (new Date(d).getTime() - now.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
  for (const [unit, secs] of UNITS) {
    if (Math.abs(diff) >= secs || unit === "second")
      return rtf.format(Math.round(diff / secs), unit);
  }
  return "";
}

export function formatNumber(n: number, opts?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(LOCALE, opts).format(n);
}

export function compactNumber(n: number) {
  return formatNumber(n, { notation: "compact", maximumFractionDigits: 1 });
}

export function hoursBetween(a: string | Date, b: string | Date = new Date()) {
  return Math.abs(new Date(b).getTime() - new Date(a).getTime()) / 3_600_000;
}
