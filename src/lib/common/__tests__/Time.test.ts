import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AVERAGE_DAYS_PER_MONTH,
  AVERAGE_DAYS_PER_YEAR,
  formatAssessmentDateTime,
  formatRelativeTime,
  humanizeDate,
  isSameLocalCalendarDay,
  localCalendarDaysBefore,
  matchesTimestampFilterQuery,
  sleep,
  startOfLocalDayMs,
  Time,
} from "../Time";

// ---------------------------------------------------------------------------
// Tests — Time constants
// ---------------------------------------------------------------------------

describe("Time constants", () => {
  it("Millisecond equals 1", () => {
    expect(Time.Millisecond).toBe(1);
  });

  it("Second equals 1000", () => {
    expect(Time.Second).toBe(1000);
  });

  it("Minute equals 60 × 1000", () => {
    expect(Time.Minute).toBe(60_000);
  });

  it("Hour equals 60 × 60 × 1000", () => {
    expect(Time.Hour).toBe(3_600_000);
  });

  it("Day equals 24 × 60 × 60 × 1000", () => {
    expect(Time.Day).toBe(86_400_000);
  });

  it("Week equals 7 × 24 × 60 × 60 × 1000", () => {
    expect(Time.Week).toBe(604_800_000);
  });

  it("Month equals floor(DAYS_PER_MONTH × 24 × 60 × 60 × 1000)", () => {
    expect(Time.Month).toBe(
      Math.floor(AVERAGE_DAYS_PER_MONTH * 24 * 60 * 60 * 1000),
    );
  });

  it("Year equals floor(DAYS_PER_YEAR × 24 × 60 × 60 × 1000)", () => {
    expect(Time.Year).toBe(
      Math.floor(AVERAGE_DAYS_PER_YEAR * 24 * 60 * 60 * 1000),
    );
  });

  it("constants are consistent with each other", () => {
    expect(Time.Second).toBe(1000 * Time.Millisecond);
    expect(Time.Minute).toBe(60 * Time.Second);
    expect(Time.Hour).toBe(60 * Time.Minute);
    expect(Time.Day).toBe(24 * Time.Hour);
    expect(Time.Week).toBe(7 * Time.Day);
    expect(Time.Month).toBe(Math.floor(AVERAGE_DAYS_PER_MONTH * Time.Day));
    expect(Time.Year).toBe(Math.floor(AVERAGE_DAYS_PER_YEAR * Time.Day));
  });
});

// ---------------------------------------------------------------------------
// Tests — sleep
// ---------------------------------------------------------------------------

describe("sleep", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns a promise", () => {
    const result = sleep(100);
    expect(result).toBeInstanceOf(Promise);
    vi.advanceTimersByTime(100);
  });

  it("resolves after the specified delay", async () => {
    let resolved = false;
    const p = sleep(500).then(() => {
      resolved = true;
    });

    expect(resolved).toBe(false);
    vi.advanceTimersByTime(499);
    await Promise.resolve(); // flush microtasks
    expect(resolved).toBe(false);

    vi.advanceTimersByTime(1);
    await p;
    expect(resolved).toBe(true);
  });

  it("resolves with undefined", async () => {
    const p = sleep(10);
    vi.advanceTimersByTime(10);
    await expect(p).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Tests — humanizeDate
// ---------------------------------------------------------------------------

describe("humanizeDate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("with Date input", () => {
    it("returns 'just now' for recent timestamps", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const almostNow = new Date(now.getTime() - 500);
      expect(humanizeDate(almostNow)).toBe("just now");
    });

    it("returns '1 second ago' for 1 second", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const oneSecondAgo = new Date(now.getTime() - Time.Second);
      expect(humanizeDate(oneSecondAgo)).toBe("1 second ago");
    });

    it("returns '5 seconds ago' for 5 seconds (plural)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const fiveSecondsAgo = new Date(now.getTime() - 5 * Time.Second);
      expect(humanizeDate(fiveSecondsAgo)).toBe("5 seconds ago");
    });

    it("returns '1 minute ago' for 1 minute", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const oneMinuteAgo = new Date(now.getTime() - Time.Minute);
      expect(humanizeDate(oneMinuteAgo)).toBe("1 minute ago");
    });

    it("returns '15 minutes ago' for 15 minutes (plural)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const fifteenMinutesAgo = new Date(now.getTime() - 15 * Time.Minute);
      expect(humanizeDate(fifteenMinutesAgo)).toBe("15 minutes ago");
    });

    it("returns '1 hour ago' for 1 hour", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const oneHourAgo = new Date(now.getTime() - Time.Hour);
      expect(humanizeDate(oneHourAgo)).toBe("1 hour ago");
    });

    it("returns '3 hours ago' for 3 hours (plural)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const threeHoursAgo = new Date(now.getTime() - 3 * Time.Hour);
      expect(humanizeDate(threeHoursAgo)).toBe("3 hours ago");
    });

    it("returns '1 day ago' for 1 day", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const oneDayAgo = new Date(now.getTime() - Time.Day);
      expect(humanizeDate(oneDayAgo)).toBe("1 day ago");
    });

    it("returns '4 days ago' for 4 days (plural)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const fourDaysAgo = new Date(now.getTime() - 4 * Time.Day);
      expect(humanizeDate(fourDaysAgo)).toBe("4 days ago");
    });

    it("returns '1 week ago' for 1 week", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const oneWeekAgo = new Date(now.getTime() - Time.Week);
      expect(humanizeDate(oneWeekAgo)).toBe("1 week ago");
    });

    it("returns '2 weeks ago' for 2 weeks (plural)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const twoWeeksAgo = new Date(now.getTime() - 2 * Time.Week);
      expect(humanizeDate(twoWeeksAgo)).toBe("2 weeks ago");
    });

    it("returns '1 month ago' for 1 month", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const oneMonthAgo = new Date(now.getTime() - Time.Month);
      expect(humanizeDate(oneMonthAgo)).toBe("1 month ago");
    });

    it("returns '6 months ago' for 6 months (plural)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const sixMonthsAgo = new Date(now.getTime() - 6 * Time.Month);
      expect(humanizeDate(sixMonthsAgo)).toBe("6 months ago");
    });

    it("returns '1 year ago' for 1 year", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const oneYearAgo = new Date(now.getTime() - Time.Year);
      expect(humanizeDate(oneYearAgo)).toBe("1 year ago");
    });

    it("returns '3 years ago' for 3 years (plural)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const threeYearsAgo = new Date(now.getTime() - 3 * Time.Year);
      expect(humanizeDate(threeYearsAgo)).toBe("3 years ago");
    });
  });

  describe("edge cases", () => {
    it("handles exactly at unit boundary (60 seconds = 1 minute)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const sixtySecondsAgo = new Date(now.getTime() - 60 * Time.Second);
      expect(humanizeDate(sixtySecondsAgo)).toBe("1 minute ago");
    });

    it("handles just below unit boundary (59 seconds)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const fiftyNineSecondsAgo = new Date(now.getTime() - 59 * Time.Second);
      expect(humanizeDate(fiftyNineSecondsAgo)).toBe("59 seconds ago");
    });

    it("uses the largest applicable unit", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      // 90 minutes should be "1 hour ago" not "90 minutes ago"
      const ninetyMinutesAgo = new Date(now.getTime() - 90 * Time.Minute);
      expect(humanizeDate(ninetyMinutesAgo)).toBe("1 hour ago");
    });

    it("handles very small differences (< 1 second)", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      const justNow = new Date(now.getTime() - 100);
      expect(humanizeDate(justNow)).toBe("just now");
    });

    it("handles zero difference", () => {
      const now = new Date("2026-04-01T12:00:00.000Z");
      vi.setSystemTime(now);

      expect(humanizeDate(now)).toBe("just now");
    });
  });
});

// ---------------------------------------------------------------------------
// Tests — local calendar day helpers
// ---------------------------------------------------------------------------

const withTimezone = <T>(tz: string, run: () => T): T => {
  const previousTz = process.env.TZ;
  process.env.TZ = tz;
  try {
    return run();
  } finally {
    if (previousTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousTz;
    }
  }
};

describe("localCalendarDaysBefore", () => {
  it("counts whole local calendar days, not rolling 24-hour windows", () => {
    const now = new Date(2026, 5, 18, 1, 0).getTime();
    const earlierSameDay = new Date(2026, 5, 18, 0, 30).getTime();
    const yesterdayLate = new Date(2026, 5, 17, 23, 0).getTime();

    expect(localCalendarDaysBefore(now, earlierSameDay)).toBe(0);
    expect(localCalendarDaysBefore(now, yesterdayLate)).toBe(1);
  });

  it("counts one calendar day across US spring-forward (America/New_York)", () => {
    withTimezone("America/New_York", () => {
      const march8 = new Date(2026, 2, 8, 15, 0).getTime();
      const march9 = new Date(2026, 2, 9, 10, 0).getTime();
      const midnightGapMs =
        startOfLocalDayMs(march9) - startOfLocalDayMs(march8);

      expect(midnightGapMs).toBe(23 * 60 * 60 * 1000);
      expect(localCalendarDaysBefore(march9, march8)).toBe(1);
    });
  });
});

describe("isSameLocalCalendarDay", () => {
  it("matches timestamps on the same local date", () => {
    const morning = new Date(2026, 5, 18, 8, 0).getTime();
    const evening = new Date(2026, 5, 18, 20, 0).getTime();
    const nextDay = new Date(2026, 5, 19, 0, 1).getTime();

    expect(isSameLocalCalendarDay(morning, evening)).toBe(true);
    expect(isSameLocalCalendarDay(morning, nextDay)).toBe(false);
  });
});

describe("matchesTimestampFilterQuery", () => {
  it("matches today and yesterday by local calendar day", () => {
    const now = new Date(2026, 5, 18, 12, 0).getTime();
    const todayMorning = new Date(2026, 5, 18, 1, 0).getTime();
    const yesterday = new Date(2026, 5, 17, 15, 0).getTime();

    expect(matchesTimestampFilterQuery(todayMorning, now, "today")).toBe(true);
    expect(matchesTimestampFilterQuery(yesterday, now, "today")).toBe(false);
    expect(matchesTimestampFilterQuery(yesterday, now, "yesterday")).toBe(true);
  });

  it("does not treat a 23-hour-old timestamp as today", () => {
    const now = new Date(2026, 5, 18, 1, 0).getTime();
    const previousCalendarDay = new Date(2026, 5, 17, 2, 0).getTime();

    expect(matchesTimestampFilterQuery(previousCalendarDay, now, "today")).toBe(
      false,
    );
  });

  it("matches ISO date-only filter against local calendar day", () => {
    const item = new Date(2026, 5, 18, 14, 30).getTime();
    const now = new Date(2026, 5, 20, 9, 0).getTime();

    expect(matchesTimestampFilterQuery(item, now, "2026-06-18")).toBe(true);
    expect(matchesTimestampFilterQuery(item, now, "2026-06-17")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Tests — formatAssessmentDateTime
// ---------------------------------------------------------------------------

describe("formatAssessmentDateTime", () => {
  it("returns '-' for missing values", () => {
    expect(formatAssessmentDateTime()).toBe("-");
    expect(formatAssessmentDateTime(null)).toBe("-");
    expect(formatAssessmentDateTime("")).toBe("-");
  });

  it("returns '-' for invalid dates", () => {
    expect(formatAssessmentDateTime("not-a-date")).toBe("-");
    expect(formatAssessmentDateTime(new Date(NaN))).toBe("-");
  });

  it("formats a valid date", () => {
    const formatted = formatAssessmentDateTime("2026-06-18T08:20:00.000Z");
    expect(formatted).toContain("2026");
    expect(formatted).toContain("June");
  });

  it("includes a short timezone label", () => {
    const formatted = formatAssessmentDateTime("2026-06-18T08:20:00.000Z");
    expect(formatted).toMatch(
      /\b(?:GMT|UTC|[A-Z]{2,5}|[+-]\d{1,2}(?::\d{2})?)\b/,
    );
  });

  it("formats epoch milliseconds like ISO strings", () => {
    const iso = "2026-06-18T08:20:00.000Z";
    const ms = new Date(iso).getTime();
    expect(formatAssessmentDateTime(ms)).toBe(formatAssessmentDateTime(iso));
  });

  it("formats Date objects like ISO strings", () => {
    const iso = "2026-06-18T08:20:00.000Z";
    expect(formatAssessmentDateTime(new Date(iso))).toBe(
      formatAssessmentDateTime(iso),
    );
  });

  it("treats the Unix epoch as a valid timestamp", () => {
    expect(formatAssessmentDateTime(0)).toBe(
      formatAssessmentDateTime("1970-01-01T00:00:00.000Z"),
    );
  });
});

// ---------------------------------------------------------------------------
// Tests — formatRelativeTime
// ---------------------------------------------------------------------------

describe("formatRelativeTime", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns '-' for missing or invalid values", () => {
    expect(formatRelativeTime()).toBe("-");
    expect(formatRelativeTime("")).toBe("-");
    expect(formatRelativeTime("not-a-date")).toBe("-");
  });

  it("returns relative minutes for recent timestamps", () => {
    const now = new Date("2026-04-01T12:00:00.000Z");
    vi.setSystemTime(now);

    const nineMinutesAgo = new Date(now.getTime() - 9 * 60 * 1000);
    expect(formatRelativeTime(nineMinutesAgo)).toBe("9 minutes ago");
  });

  it("returns 'today' for same-day timestamps", () => {
    const now = new Date("2026-04-01T12:00:00.000Z");
    vi.setSystemTime(now);

    const earlierToday = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    expect(formatRelativeTime(earlierToday)).toBe("2 hours ago");
  });

  it("accepts epoch milliseconds", () => {
    const now = new Date("2026-04-01T12:00:00.000Z");
    vi.setSystemTime(now);

    const oneDayAgoMs = now.getTime() - 24 * 60 * 60 * 1000;
    expect(formatRelativeTime(oneDayAgoMs)).toBe("yesterday");
  });

  it("uses absolute local time when the timestamp appears in the future", () => {
    const now = new Date("2026-04-01T12:00:00.000Z");
    vi.setSystemTime(now);

    const fiftyEightMinutesAhead = new Date(now.getTime() + 58 * 60 * 1000);
    expect(formatRelativeTime(fiftyEightMinutesAhead)).toBe(
      formatAssessmentDateTime(fiftyEightMinutesAhead),
    );
  });
});
