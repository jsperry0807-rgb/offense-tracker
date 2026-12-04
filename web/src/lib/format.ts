import type { Classroom, Student } from "./types";

/** Milliseconds in one local calendar day (used for simple date arithmetic). */
const DAY_MS = 86_400_000;

/**
 * Return a new `Date` offset by whole days from `date`.
 *
 * The existing time-of-day is preserved. This is only used for day-granularity
 * math on top of midnight boundaries, so it does not need DST-aware handling.
 */
export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Midnight at the start of the current local day. */
export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** The final millisecond of the current local day. */
export function endOfToday(): Date {
  return new Date(startOfToday().getTime() + DAY_MS - 1);
}

/**
 * Midnight `days` days before today (local time).
 *
 * `startOfDaysAgo(6)` is the start of a seven-day window that includes today.
 */
export function startOfDaysAgo(days: number): Date {
  return new Date(startOfToday().getTime() - days * DAY_MS);
}

/**
 * Build a student's display name from first and last name.
 *
 * Missing names are omitted rather than producing stray whitespace.
 */
export function nameOf(student: Pick<Student, "firstName" | "lastName">) {
  return [student.firstName, student.lastName].filter(Boolean).join(" ");
}

/**
 * Build a two-letter avatar label (`Ada Lovelace` → `AL`).
 *
 * Falls back to an empty string when both names are blank; callers can then use
 * their own fallback.
 */
export function initialsOf(student: Pick<Student, "firstName" | "lastName">) {
  return `${student.firstName.charAt(0)}${student.lastName.charAt(0)}`.toUpperCase();
}

/** Format a class as `Period 8 · Geometry` for headings and switchers. */
export function classLabel(classroom: Pick<Classroom, "period" | "name">) {
  return `${classroom.period} · ${classroom.name}`;
}

/** Compact period label (`Period 8` → `P8`) for tight spaces. */
export function classShort(classroom: Pick<Classroom, "period">) {
  return classroom.period.replace(/^Period\s+/i, "P");
}

/** Format a timestamp as a locale-aware clock time such as `2:45 PM`. */
export function formatTime(value: string | Date) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

/** Format a timestamp as a short month/day label such as `Sep 4`. */
export function formatDay(value: string | Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

/** Format a date as a weekday heading such as `Thu, Sep 4`. */
export function formatDateHeading(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(value);
}

/**
 * Human-friendly relative day with time-of-day context.
 *
 * Returns `Today · 2:45 PM` for today, `Yesterday`, or a short `Sep 4` label for
 * older entries. Local calendar days are compared, not rolling 24-hour spans.
 */
export function formatRelativeDay(value: string | Date) {
  const day = new Date(value);
  const today = startOfToday();
  const target = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const diff = Math.round((today.getTime() - target.getTime()) / DAY_MS);
  if (diff === 0) return `Today · ${formatTime(day)}`;
  if (diff === 1) return "Yesterday";
  return formatDay(day);
}

/** Time-of-day greeting used on the Home dashboard. */
export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
