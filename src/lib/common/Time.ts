export const ONE_MILLISECOND = 1;
export const ONE_SECOND_IN_MILLISECOND = 1000 * ONE_MILLISECOND;
export const ONE_MINUTE_IN_MILLISECOND = 60 * ONE_SECOND_IN_MILLISECOND;
export const ONE_HOUR_IN_MILLISECOND = 60 * ONE_MINUTE_IN_MILLISECOND;
export const ONE_DAY_IN_MILLISECOND = 24 * ONE_HOUR_IN_MILLISECOND;
export const ONE_WEEK_IN_MILLISECOND = 7 * ONE_DAY_IN_MILLISECOND;
export const AVERAGE_DAYS_PER_MONTH = 30.44;
export const AVERAGE_DAYS_PER_YEAR = 365.25;

export const Time = {
  Millisecond: ONE_MILLISECOND,
  Second: ONE_SECOND_IN_MILLISECOND,
  Minute: ONE_MINUTE_IN_MILLISECOND,
  Hour: ONE_HOUR_IN_MILLISECOND,
  Day: ONE_DAY_IN_MILLISECOND,
  Week: ONE_WEEK_IN_MILLISECOND,
  Month: Math.floor(AVERAGE_DAYS_PER_MONTH * ONE_DAY_IN_MILLISECOND),
  Year: Math.floor(AVERAGE_DAYS_PER_YEAR * ONE_DAY_IN_MILLISECOND),
} as const;
export type Time = (typeof Time)[keyof typeof Time];

export const sleep = (delayMs: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });

const TIME_UNITS: Array<[string, number]> = [
  ["year", Time.Year],
  ["month", Time.Month],
  ["week", Time.Week],
  ["day", Time.Day],
  ["hour", Time.Hour],
  ["minute", Time.Minute],
  ["second", Time.Second],
];

export function humanizeDate(when: Date): string {
  const diff = new Date().getTime() - when.getTime();
  for (const [unit, milliseconds] of TIME_UNITS) {
    const quotient = Math.floor(diff / milliseconds);
    if (quotient > 0) {
      return `${quotient} ${unit}${quotient > 1 ? "s" : ""} ago`;
    }
  }
  return "just now";
}

/** Midnight at the start of the local calendar day for `ms`. */
export function startOfLocalDayMs(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * Proleptic Gregorian day index from local calendar components (`month` 0–11).
 * Elapsed ms between local midnights can be 23h or 25h on DST boundaries; ordinals stay correct.
 */
const localCalendarDayOrdinal = (
  year: number,
  month: number,
  day: number,
): number => {
  const a = Math.floor((14 - (month + 1)) / 12);
  const y = year + 4800 - a;
  const m = month + 1 + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
};

const localCalendarDayOrdinalFromMs = (ms: number): number => {
  const d = new Date(ms);
  return localCalendarDayOrdinal(d.getFullYear(), d.getMonth(), d.getDate());
};

/**
 * Whole local calendar days from `itemMs` to `nowMs` (0 = same day, 1 = yesterday).
 * Negative when `itemMs` falls on a local day after `nowMs`.
 */
export function localCalendarDaysBefore(nowMs: number, itemMs: number): number {
  return (
    localCalendarDayOrdinalFromMs(nowMs) - localCalendarDayOrdinalFromMs(itemMs)
  );
}

export function isSameLocalCalendarDay(aMs: number, bMs: number): boolean {
  return startOfLocalDayMs(aMs) === startOfLocalDayMs(bMs);
}

/** Matches assessment table timestamp column filter queries (local calendar days). */
export function matchesTimestampFilterQuery(
  itemMs: number,
  nowMs: number,
  filterValue: string,
): boolean {
  if (!itemMs) {
    return false;
  }
  const query = filterValue.trim().toLowerCase();
  const daysBefore = localCalendarDaysBefore(nowMs, itemMs);

  if (query === "today") {
    return daysBefore === 0;
  }
  if (query === "yesterday") {
    return daysBefore === 1;
  }
  if (query === "last 7 days" || query === "past 7 days" || query === "week") {
    return daysBefore >= 0 && daysBefore < 7;
  }
  if (
    query === "last 30 days" ||
    query === "past 30 days" ||
    query === "month" ||
    query === "last month"
  ) {
    return daysBefore >= 0 && daysBefore < 30;
  }

  const rel = query.match(/(\d+)\s*(d|day|days)\b/);
  if (rel) {
    const days = Number(rel[1]);
    if (!Number.isNaN(days)) {
      return daysBefore >= 0 && daysBefore < days;
    }
  }

  const isoDateOnly = filterValue.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    const y = Number(isoDateOnly[1]);
    const m = Number(isoDateOnly[2]) - 1;
    const d = Number(isoDateOnly[3]);
    const item = new Date(itemMs);
    return (
      item.getFullYear() === y && item.getMonth() === m && item.getDate() === d
    );
  }

  const parsed = new Date(filterValue);
  if (!Number.isNaN(parsed.getTime())) {
    return isSameLocalCalendarDay(itemMs, parsed.getTime());
  }

  return formatRelativeTime(itemMs).toLowerCase().includes(query);
}

/** Long-form timestamp for assessment tables and report headers. */
export function formatAssessmentDateTime(
  when?: string | number | Date | null,
): string {
  if (when == null || when === "") {
    return "-";
  }
  const date = new Date(when);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export function formatRelativeTime(updatedAt?: string | number | Date): string {
  if (!updatedAt) return "-";
  const date = new Date(updatedAt);
  if (isNaN(date.getTime())) return "-";

  const now = new Date();
  const diffMs = date.getTime() - now.getTime();

  // API timestamps are historical; "in N minutes" usually means clock skew or TZ parse drift.
  if (diffMs > 0) {
    return formatAssessmentDateTime(date);
  }

  const absMs = Math.abs(diffMs);

  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const week = 7 * day;
  const month = 30 * day;
  const year = 365 * day;

  let unit: Intl.RelativeTimeFormatUnit = "second";
  let value = 0;

  if (absMs < minute) {
    unit = "second";
    value = Math.round(diffMs / 1000);
  } else if (absMs < hour) {
    unit = "minute";
    value = Math.round(diffMs / minute);
  } else if (absMs < day) {
    unit = "hour";
    value = Math.round(diffMs / hour);
  } else if (absMs < week) {
    unit = "day";
    value = Math.round(diffMs / day);
  } else if (absMs < month) {
    unit = "week";
    value = Math.round(diffMs / week);
  } else if (absMs < year) {
    unit = "month";
    value = Math.round(diffMs / month);
  } else {
    unit = "year";
    value = Math.round(diffMs / year);
  }

  return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
    value,
    unit,
  );
}
