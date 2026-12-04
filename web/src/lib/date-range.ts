import { endOfToday, startOfDaysAgo, startOfToday } from "./format";
import type { DateWindow } from "./types";

/** Date presets offered by the shared range control. */
export type RangePreset = "today" | "7d" | "30d" | "month" | "custom";

/**
 * Raw URL search parameters for a date range.
 *
 * Pages receive these directly from `searchParams`; `range` is the preset key
 * and `from`/`to` are `YYYY-MM-DD` strings used by the custom date inputs.
 */
export type RangeParams = {
  range?: string;
  from?: string;
  to?: string;
};

/**
 * A resolved, inclusive date window plus display metadata.
 *
 * `from`/`to` are real `Date` bounds suitable for store queries, while
 * `start`/`end` are safe values for native `<input type="date">` elements.
 */
export type DateRange = DateWindow & {
  preset: RangePreset;
  /** `YYYY-MM-DD` values for the native date inputs. */
  start: string;
  end: string;
  label: string;
  shortLabel: string;
};

/** Preset buttons rendered by `DateRangeControls`, in display order. */
export const RANGE_PRESETS: Array<{ key: RangePreset; label: string }> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "month", label: "This month" },
  { key: "custom", label: "Custom" },
];

/** Midnight at the start of the given local day. */
function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** The final millisecond of the given local day. */
function endOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

/**
 * Parse a strict `YYYY-MM-DD` value into a local `Date`.
 *
 * Returns `null` for missing or malformed values so callers can fall back to a
 * default range instead of showing an invalid date.
 */
function parseDay(value: string | undefined): Date | null {
  if (!value) return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Serialize a local date as the `YYYY-MM-DD` format date inputs expect. */
function inputValue(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Short `Sep 4` label used inside range summaries. */
function dayLabel(date: Date) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
}

/** Assemble the public `DateRange` shape from resolved bounds. */
function build(preset: RangePreset, from: Date, to: Date, shortLabel: string): DateRange {
  const span = `${dayLabel(from)} – ${dayLabel(to)}`;
  return {
    preset,
    from,
    to,
    start: inputValue(from),
    end: inputValue(to),
    label: preset === "today" ? `Today · ${dayLabel(from)}` : span,
    shortLabel,
  };
}

/**
 * Resolve the report/roster date controls into an inclusive local-time window.
 * Presets ignore `from`/`to`; a custom range falls back to the last 7 days when
 * the dates are missing or invalid.
 *
 * If a custom range is reversed, the bounds are swapped so `from` is always the
 * earlier day. Unknown presets fall back to the default seven-day window.
 */
export function resolveDateRange(params: RangeParams): DateRange {
  switch (params.range) {
    case "today":
      return build("today", startOfToday(), endOfToday(), "today");
    case "30d":
      return build("30d", startOfDaysAgo(29), endOfToday(), "30d");
    case "month":
      return build(
        "month",
        new Date(startOfToday().getFullYear(), startOfToday().getMonth(), 1),
        endOfToday(),
        "month",
      );
    case "custom": {
      const parsedFrom = parseDay(params.from);
      const parsedTo = parseDay(params.to);
      let from = startOfDay(parsedFrom ?? startOfDaysAgo(6));
      let to = endOfDay(parsedTo ?? new Date());
      if (from.getTime() > to.getTime()) {
        [from, to] = [startOfDay(to), endOfDay(from)];
      }
      return build("custom", from, to, "range");
    }
    default:
      return build("7d", startOfDaysAgo(6), endOfToday(), "7d");
  }
}
