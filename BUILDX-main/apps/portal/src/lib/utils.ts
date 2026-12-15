import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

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
    if (Math.abs(diff) >= secs || unit === "second") {
      return rtf.format(Math.round(diff / secs), unit);
    }
  }
  return "";
}

export function initials(name?: string | null) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function formatStudentTag(fullName?: string | null, rollNumber?: string | null) {
  const cleanName = (fullName ?? "")
    .trim()
    .replace(/[.\s]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const roll = rollNumber?.trim();
  if (cleanName && roll) return `${cleanName}_x_${roll}`;
  if (cleanName) return fullName?.trim() || cleanName;
  return roll || "BuildX Student";
}

export function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
